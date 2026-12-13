// Where uploaded files live. Keys are made by the server (never from a file name),
// so nothing a user types can choose or escape the folder.
// Deployed (BLOB_READ_WRITE_TOKEN set): a private Vercel Blob store, because Vercel's disk is
// read-only. Otherwise ./uploads, so development and tests stay offline. Files are always
// streamed through the app's logged-in routes; a blob URL never reaches the browser.

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { BlobNotFoundError, del, get, put } from "@vercel/blob";

const ROOT = path.resolve("uploads");

function inBlob(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function pathFor(key: string): string {
  const full = path.resolve(ROOT, key);
  if (!full.startsWith(ROOT + path.sep))
    throw new Error(`Storage key outside the uploads folder: ${key}`);
  return full;
}

/** Fails if the key already exists, so a file is never silently overwritten. */
export async function saveFile(key: string, bytes: Uint8Array): Promise<void> {
  if (inBlob()) {
    // Blob refuses an existing pathname unless allowOverwrite is set.
    await put(key, Buffer.from(bytes), { access: "private", addRandomSuffix: false });
    return;
  }
  const full = pathFor(key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes, { flag: "wx" });
}

export async function readStoredFile(key: string): Promise<Buffer> {
  if (inBlob()) {
    const found = await get(key, { access: "private" });
    if (!found || found.statusCode !== 200) throw new Error(`Stored file not found: ${key}`);
    return Buffer.from(await new Response(found.stream).arrayBuffer());
  }
  return readFile(pathFor(key));
}

/** Deleting a file that isn't there is not an error. */
export async function deleteFile(key: string): Promise<void> {
  if (inBlob()) {
    await del(key).catch((error: unknown) => {
      if (!(error instanceof BlobNotFoundError)) throw error;
    });
    return;
  }
  await rm(pathFor(key), { force: true });
}
