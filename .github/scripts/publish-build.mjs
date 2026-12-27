// Publishes an app build (.apk) to one GitHub Release that keeps every build:
//   - the newest file is always <name>.<ext>
//   - before uploading, the current <name>.<ext> is renamed to <name>-v<version>.<ext>, using the version it was built with
//     (kept in the asset's label), then <name>-v<version>-2.<ext>, -3, ... if that name is taken
//   - nothing is ever deleted or overwritten
//
// Env: GH_TOKEN, GITHUB_REPOSITORY, FILE_PATH, FILE_EXT (apk), APP_NAME (e.g. homeledger-tenant), VERSION, BUILD, SHA,
//      RELEASE_TAG, RELEASE_TITLE
// Tests: node --test .github/scripts

import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

/** The version an asset was built with, from its label ("v1.0.0 · build 12 · abc1234"). */
export function versionFromLabel(label) {
  const m = /^v(\S+)/.exec(label ?? "");
  return m ? m[1] : "unknown";
}

export function assetLabel({ version, build, sha }) {
  return `v${version} · build ${build} · ${String(sha).slice(0, 7)}`;
}

/** First free archive name: <name>-v<version>.<ext>, then -2, -3, ... */
export function archiveName(name, version, takenNames, ext = "apk") {
  const taken = new Set(takenNames);
  const base = `${name}-v${version}`;
  if (!taken.has(`${base}.${ext}`)) return `${base}.${ext}`;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}.${ext}`)) return `${base}-${n}.${ext}`;
}

export const CONTENT_TYPES = { apk: "application/vnd.android.package-archive" };

/** Renames the current latest file (if any) and uploads the new one as <name>.<ext>. Returns what it did. */
export async function publishBuild(client, { name, ext = "apk", tag, title, notes, version, build, sha, bytes }) {
  let release = await client.getReleaseByTag(tag);
  if (!release) {
    try {
      release = await client.createRelease({ tag, title, sha, notes });
    } catch (err) {
      // If another run created the release in the meantime, use it.
      release = await client.getReleaseByTag(tag);
      if (!release) throw err;
    }
  }

  const assets = await client.listAssets(release.id);
  const latestName = `${name}.${ext}`;
  const current = assets.find((a) => a.name === latestName);
  let archivedAs = null;
  if (current) {
    archivedAs = archiveName(
      name,
      versionFromLabel(current.label),
      assets.map((a) => a.name),
      ext,
    );
    await client.renameAsset(current.id, archivedAs);
  }

  await client.uploadAsset(release, latestName, assetLabel({ version, build, sha }), bytes, CONTENT_TYPES[ext] ?? "application/octet-stream");
  await client.updateRelease(release.id, { title, notes });
  return { releaseId: release.id, uploaded: latestName, archivedAs };
}

/** GitHub REST client for the calls above. */
export function githubClient({ token, repo, api = "https://api.github.com" }) {
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  async function call(method, url, body, extra = {}) {
    const res = await fetch(url.startsWith("http") ? url : `${api}/repos/${repo}${url}`, {
      method,
      headers: { ...headers, ...(body && !extra["Content-Type"] ? { "Content-Type": "application/json" } : {}), ...extra },
      body: body && !extra["Content-Type"] ? JSON.stringify(body) : body,
    });
    if (res.status === 404 && method === "GET") return null;
    if (!res.ok) throw new Error(`${method} ${url} failed: ${res.status} ${await res.text()}`);
    return res.status === 204 ? null : res.json();
  }
  return {
    getReleaseByTag: (tag) => call("GET", `/releases/tags/${encodeURIComponent(tag)}`),
    createRelease: ({ tag, title, sha, notes }) => call("POST", "/releases", { tag_name: tag, target_commitish: sha, name: title, body: notes }),
    async listAssets(id) {
      const all = [];
      for (let page = 1; ; page++) {
        const batch = await call("GET", `/releases/${id}/assets?per_page=100&page=${page}`);
        all.push(...(batch ?? []));
        if (!batch || batch.length < 100) return all;
      }
    },
    renameAsset: (id, newName) => call("PATCH", `/releases/assets/${id}`, { name: newName }),
    uploadAsset: (release, assetName, label, bytes, contentType) => {
      const base = release.upload_url.replace(/\{.*\}$/, "");
      const q = new URLSearchParams({ name: assetName, label });
      return call("POST", `${base}?${q}`, bytes, { "Content-Type": contentType });
    },
    updateRelease: (id, { title, notes }) => call("PATCH", `/releases/${id}`, { name: title, body: notes }),
  };
}

async function main() {
  const env = process.env;
  for (const k of ["GH_TOKEN", "GITHUB_REPOSITORY", "FILE_PATH", "FILE_EXT", "APP_NAME", "VERSION", "BUILD", "SHA", "RELEASE_TAG", "RELEASE_TITLE"]) {
    if (!env[k]) throw new Error(`Missing env ${k}`);
  }
  const client = githubClient({ token: env.GH_TOKEN, repo: env.GITHUB_REPOSITORY });
  const n = env.APP_NAME;
  const notes = [
    `Newest build from main: **${n}.apk**. Each file's label shows its version, build number and commit.`,
    "",
    `Older builds stay below, renamed ${n}-v<version>.apk (then -2, -3, ...). Nothing is deleted.`,
    "",
    "Download the .apk on your Android phone and open it to install.",
  ].join("\n");
  const result = await publishBuild(client, {
    name: n,
    ext: env.FILE_EXT,
    tag: env.RELEASE_TAG,
    title: env.RELEASE_TITLE,
    notes,
    version: env.VERSION,
    build: env.BUILD,
    sha: env.SHA,
    bytes: await readFile(env.FILE_PATH),
  });
  console.log(result.archivedAs ? `Renamed previous build to ${result.archivedAs}` : "No previous build to rename");
  console.log(`Uploaded ${result.uploaded}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
