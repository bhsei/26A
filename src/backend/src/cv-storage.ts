import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const STORAGE_KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.pdf$/i;

function storedPath(storagePath: string, key: string): string {
  if (!STORAGE_KEY_PATTERN.test(key)) throw new Error("Invalid CV storage key");
  const root = resolve(storagePath);
  const file = resolve(root, key);
  if (dirname(file) !== root) throw new Error("Invalid CV storage path");
  return file;
}

export async function storeCv(storagePath: string, bytes: Buffer): Promise<string> {
  const key = `${randomUUID()}.pdf`;
  const file = storedPath(storagePath, key);
  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  await writeFile(file, bytes, { flag: "wx", mode: 0o600 });
  return key;
}

export async function readCv(storagePath: string, key: string): Promise<Buffer> {
  return readFile(storedPath(storagePath, key));
}

export async function removeCv(storagePath: string, key: string): Promise<void> {
  try {
    await unlink(storedPath(storagePath, key));
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") {
      return;
    }
    throw error;
  }
}
