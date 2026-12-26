import { fetch as expoFetch } from "expo/fetch";
import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";
import { reachableUrl } from "./config";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];

export type PickedFile = { uri: string; name: string; type: string; size: number };
/** A presigned upload as the server returns it. */
export type PresignedUpload = { url: string; method: string; headers: Record<string, string> };

/** Reads a picked file's bytes (native: expo-file-system; web preview: the blob: URL). */
export async function readBytes(uri: string): Promise<Uint8Array> {
  if (Platform.OS === "web") return new Uint8Array(await (await globalThis.fetch(uri)).arrayBuffer());
  return new Uint8Array(await new File(uri).arrayBuffer());
}

/**
 * The real type from the file's first bytes. The picker's mimeType can't be trusted: Android re-encodes
 * a PNG screenshot as JPEG when it compresses, but still reports image/png, and the server checks the bytes.
 */
export function sniffImageType(b: Uint8Array): ImageType | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length >= 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

/** Reads an image and checks its type and size before asking the server for an upload URL. */
export async function readImage(file: PickedFile, maxBytes: number, what = "The photo") {
  const bytes = await readBytes(file.uri);
  const contentType = sniffImageType(bytes);
  if (!contentType) throw new Error(`${what} must be a JPG, PNG or WebP image`);
  if (bytes.length > maxBytes) throw new Error(`${what} must be under ${Math.round(maxBytes / 1024 / 1024)} MB`);
  return { bytes, contentType };
}

/** PUTs the bytes to a presigned URL. expo/fetch sends them as they are (React Native's fetch can mangle binary bodies). */
export async function putBytes(upload: PresignedUpload, bytes: Uint8Array, what = "The photo") {
  const res = await expoFetch(reachableUrl(upload.url), { method: upload.method, headers: upload.headers, body: bytes as Uint8Array<ArrayBuffer> });
  if (!res.ok) throw new Error(`${what} didn't upload (${res.status}). Try again.`);
}

/** Opens the photo library. Returns the picked images (empty if cancelled). */
export async function pickImages(limit = 1): Promise<PickedFile[]> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, allowsMultipleSelection: limit > 1, selectionLimit: limit });
  if (r.canceled) return [];
  return r.assets.map((a, i) => ({ uri: a.uri, name: a.fileName ?? `photo-${i + 1}.jpg`, type: a.mimeType ?? "image/jpeg", size: a.fileSize ?? 0 }));
}
