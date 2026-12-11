// Where uploaded files live. Keys are made by the server (never from a file name),
// so nothing a user types can choose or escape the folder.
// shortcut: local disk only (./uploads); add a Vercel Blob version of these three functions when deploying (Phase 9).

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve("uploads");

function pathFor(key: string): string {
  const full = path.resolve(ROOT, key);
  if (!full.startsWith(ROOT + path.sep))
    throw new Error(`Storage key outside the uploads folder: ${key}`);
  return full;
}

/** Fails if the key already exists, so a file is never silently overwritten. */
export async function saveFile(key: string, bytes: Uint8Array): Promise<void> {
  const full = pathFor(key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes, { flag: "wx" });
}

export async function readStoredFile(key: string): Promise<Buffer> {
  return readFile(pathFor(key));
}

/** Deleting a file that isn't there is not an error. */
export async function deleteFile(key: string): Promise<void> {
  await rm(pathFor(key), { force: true });
}
