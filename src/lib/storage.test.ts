import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const blob = vi.hoisted(() => ({ put: vi.fn(), get: vi.fn(), del: vi.fn() }));
vi.mock("@vercel/blob", async (original) => ({
  ...(await original<typeof import("@vercel/blob")>()),
  ...blob,
}));

const { BlobNotFoundError } = await import("@vercel/blob");
const { deleteFile, readStoredFile, saveFile } = await import("./storage");

describe("storage on local disk (no Blob token)", () => {
  const dir = `test-${randomUUID()}`;
  beforeEach(() => vi.stubEnv("BLOB_READ_WRITE_TOKEN", ""));
  afterEach(() => vi.unstubAllEnvs());
  afterAll(() => rm(`uploads/${dir}`, { recursive: true, force: true }));

  it("saves, reads back, refuses to overwrite, and deletes twice without error", async () => {
    const key = `${dir}/a.pdf`;
    await saveFile(key, new Uint8Array([1, 2, 3]));
    expect([...(await readStoredFile(key))]).toEqual([1, 2, 3]);
    await expect(saveFile(key, new Uint8Array([9]))).rejects.toThrow();
    await deleteFile(key);
    await deleteFile(key);
    expect(blob.put).not.toHaveBeenCalled();
  });

  it("refuses a key outside the uploads folder", async () => {
    await expect(saveFile("../escape.pdf", new Uint8Array([1]))).rejects.toThrow(/outside/);
  });
});

describe("storage on Vercel Blob (token set)", () => {
  beforeEach(() => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token");
    vi.clearAllMocks();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("saves privately under the exact key, without overwriting", async () => {
    await saveFile("briefs/x/y.pdf", new Uint8Array([1]));
    expect(blob.put).toHaveBeenCalledWith("briefs/x/y.pdf", expect.any(Buffer), {
      access: "private",
      addRandomSuffix: false,
    });
  });

  it("reads the stream into a buffer, and fails for a missing file", async () => {
    blob.get.mockResolvedValueOnce({ statusCode: 200, stream: new Response("hi").body });
    expect((await readStoredFile("k")).toString()).toBe("hi");
    blob.get.mockResolvedValueOnce(null);
    await expect(readStoredFile("k")).rejects.toThrow(/not found/);
  });

  it("ignores a missing file on delete but passes other errors on", async () => {
    blob.del.mockRejectedValueOnce(new BlobNotFoundError());
    await expect(deleteFile("k")).resolves.toBeUndefined();
    blob.del.mockRejectedValueOnce(new Error("network"));
    await expect(deleteFile("k")).rejects.toThrow("network");
  });
});
