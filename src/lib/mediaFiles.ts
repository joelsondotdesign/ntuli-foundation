import type { Media } from "../payload-types";

/**
 * Every file stored for one Media row: the original `filename` plus the
 * `filename` of each generated size, without repeats or blanks. Each is one
 * object in storage (see scripts/upload-media-to-blob.ts).
 */
export function mediaFiles(doc: Pick<Media, "filename" | "sizes">): string[] {
  const names = [doc.filename, ...Object.values(doc.sizes ?? {}).map((size) => size?.filename)];
  return [...new Set(names.filter((name): name is string => typeof name === "string" && name !== ""))];
}
