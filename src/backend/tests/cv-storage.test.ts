import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { readCv, removeCv, storeCv } from "../src/cv-storage.js";

describe("private CV storage", () => {
  let directory: string;

  afterEach(async () => {
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  it("stores, reads and removes files under opaque generated keys", async () => {
    directory = await mkdtemp(join(tmpdir(), "adoptajob-cv-"));
    const contents = Buffer.from("%PDF-1.7\nsynthetic-only");
    const key = await storeCv(directory, contents);

    expect(key).toMatch(/^[0-9a-f-]+\.pdf$/i);
    expect(await readCv(directory, key)).toEqual(contents);
    await removeCv(directory, key);
    await expect(readCv(directory, key)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("rejects path-like storage keys", async () => {
    directory = await mkdtemp(join(tmpdir(), "adoptajob-cv-"));
    await expect(readCv(directory, "..\\outside.pdf")).rejects.toThrow("Invalid CV storage key");
  });
});
