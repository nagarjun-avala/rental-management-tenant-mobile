// Checks the APK naming on the Releases page with an in-memory release, no build or GitHub calls.
import assert from "node:assert/strict";
import { test } from "node:test";

import { archiveName, publishBuild, versionFromLabel } from "./publish-build.mjs";

function fakeClient() {
  const state = { release: null, assets: [], nextId: 1, deleted: 0 };
  return {
    state,
    getReleaseByTag: async () => state.release,
    createRelease: async ({ tag }) => (state.release = { id: 99, tag, upload_url: "https://uploads.example/assets{?name,label}" }),
    listAssets: async () => state.assets.map((a) => ({ ...a })),
    renameAsset: async (id, name) => {
      const a = state.assets.find((x) => x.id === id);
      assert.ok(!state.assets.some((x) => x.name === name), `rename would overwrite ${name}`);
      a.name = name;
    },
    uploadAsset: async (_release, name, label, bytes, contentType) => {
      assert.ok(contentType, "upload needs a content type");
      assert.ok(!state.assets.some((x) => x.name === name), `upload would overwrite ${name}`);
      state.assets.push({ id: state.nextId++, name, label, bytes: String(bytes) });
    },
    updateRelease: async () => {},
  };
}

const names = (c) => c.state.assets.map((a) => a.name).sort();
const publish = (c, version, build, ext = "apk") =>
  publishBuild(c, { name: "homeledger-tenant", ext, tag: "android-apk", title: "t", notes: "n", version, build, sha: `sha${build}abcdef`, bytes: `apk${build}` });

test("versionFromLabel reads the build version", () => {
  assert.equal(versionFromLabel("v1.2.3 · build 7 · abc1234"), "1.2.3");
  assert.equal(versionFromLabel(""), "unknown");
  assert.equal(versionFromLabel(null), "unknown");
});

test("archiveName adds -2, -3 when the name is taken", () => {
  assert.equal(archiveName("app", "1.0.0", ["app.apk"]), "app-v1.0.0.apk");
  assert.equal(archiveName("app", "1.0.0", ["app-v1.0.0.apk"]), "app-v1.0.0-2.apk");
  assert.equal(archiveName("app", "1.0.0", ["app-v1.0.0.apk", "app-v1.0.0-2.apk"]), "app-v1.0.0-3.apk");
  assert.equal(archiveName("app", "1.0.0", ["app-v1.0.0.apk", "app-v1.0.0-3.apk"]), "app-v1.0.0-2.apk");
});

test("newest is always <name>.apk and older builds are renamed, never removed", async () => {
  const c = fakeClient();

  let r = await publish(c, "1.0.0", 1);
  assert.equal(r.archivedAs, null);
  assert.deepEqual(names(c), ["homeledger-tenant.apk"]);

  r = await publish(c, "1.0.0", 2);
  assert.equal(r.archivedAs, "homeledger-tenant-v1.0.0.apk");

  r = await publish(c, "1.0.0", 3);
  assert.equal(r.archivedAs, "homeledger-tenant-v1.0.0-2.apk");

  // Version bump: the APK being replaced was still built as 1.0.0.
  r = await publish(c, "1.1.0", 4);
  assert.equal(r.archivedAs, "homeledger-tenant-v1.0.0-3.apk");

  r = await publish(c, "1.1.0", 5);
  assert.equal(r.archivedAs, "homeledger-tenant-v1.1.0.apk");

  assert.deepEqual(names(c), [
    "homeledger-tenant-v1.0.0-2.apk",
    "homeledger-tenant-v1.0.0-3.apk",
    "homeledger-tenant-v1.0.0.apk",
    "homeledger-tenant-v1.1.0.apk",
    "homeledger-tenant.apk",
  ]);
  // Each file still holds the build it was uploaded as.
  const byName = Object.fromEntries(c.state.assets.map((a) => [a.name, a.bytes]));
  assert.equal(byName["homeledger-tenant-v1.0.0.apk"], "apk1");
  assert.equal(byName["homeledger-tenant-v1.0.0-2.apk"], "apk2");
  assert.equal(byName["homeledger-tenant-v1.0.0-3.apk"], "apk3");
  assert.equal(byName["homeledger-tenant-v1.1.0.apk"], "apk4");
  assert.equal(byName["homeledger-tenant.apk"], "apk5");
});

test("uses the release another run just created", async () => {
  const c = fakeClient();
  c.createRelease = async () => {
    c.state.release = { id: 7, upload_url: "u{?name,label}" };
    throw new Error("422 already_exists");
  };
  const r = await publish(c, "1.0.0", 1);
  assert.equal(r.releaseId, 7);
});
