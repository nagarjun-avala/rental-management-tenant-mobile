import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { apiFile } from "./api";

/** File kinds the apps hand to the share sheet. UTI is the iOS type name. */
export const FILE_KINDS = {
  pdf: { mimeType: "application/pdf", UTI: "com.adobe.pdf" },
  csv: { mimeType: "text/csv", UTI: "public.comma-separated-values-text" },
  json: { mimeType: "application/json", UTI: "public.json" },
} as const;
export type FileKind = keyof typeof FILE_KINDS;

/**
 * Saves bytes or text to the app's cache and opens the phone's share sheet (save to Files, open in an app, send).
 * On web it downloads in the browser.
 */
export async function shareFile(content: ArrayBuffer | Uint8Array | string, fileName: string, kind: FileKind) {
  const { mimeType, UTI } = FILE_KINDS[kind];
  const bytes = typeof content === "string" ? new TextEncoder().encode(content) : content instanceof Uint8Array ? content : new Uint8Array(content);
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mimeType }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(bytes);
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing isn't available on this phone");
  await Sharing.shareAsync(file.uri, { mimeType, UTI, dialogTitle: fileName });
}

/** Downloads a file from the API (a PDF unless said otherwise) and hands it to the share sheet. */
export async function saveDocument(path: string, fileName: string, kind: FileKind = "pdf") {
  await shareFile(await apiFile(path, FILE_KINDS[kind].mimeType), fileName, kind);
}
