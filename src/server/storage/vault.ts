import "server-only";
import { z } from "zod";
import { constants } from "node:fs";
import { mkdir, open, writeFile, unlink, lstat } from "node:fs/promises";
import { join } from "node:path";
import { crc32, inflateSync } from "node:zlib";
import { createHash } from "node:crypto";
import { directory } from "../db/config";
import { ensure } from "../services/access";
export const limit = 2 * 1024 * 1024;
export const digest = (data: Buffer) => createHash("sha256").update(data).digest("hex");
export function validatePNG(name: string, mime: string, data: Buffer) {
  ensure(
    /^[\w -]{1,100}\.png$/i.test(name) &&
      mime === "image/png" &&
      data.length <= limit &&
      data.subarray(0, 8).toString("hex") === "89504e470d0a1a0a",
    422,
  );
  let size = 0,
    row = 0,
    ended = false;
  const chunks: Buffer[] = [];
  for (let i = 8; i < data.length;) {
    ensure(i + 12 <= data.length && !ended, 422);
    const n = data.readUInt32BE(i),
      type = data.toString("latin1", i + 4, i + 8),
      end = i + 8 + n;
    ensure(end + 4 <= data.length && crc32(data.subarray(i + 4, end)) === data.readUInt32BE(end), 422);
    const bytes = data.subarray(i + 8, end);
    if (i === 8) {
      ensure(
        type === "IHDR" && n === 13 && bytes[8] === 8 && bytes[9] !== 3 && bytes.readUIntBE(10, 3) === 0,
        422,
      );
      const width = bytes.readUInt32BE(0),
        height = bytes.readUInt32BE(4),
        channels = [1, 0, 3, 0, 2, 0, 4][bytes[9]];
      ensure(channels && width && height && width * height <= 4000000, 422);
      row = width * channels + 1;
      size = height * row;
    } else if (type === "IDAT") chunks.push(bytes);
    else if (type === "IEND") ended = n === 0;
    else ensure(["sRGB", "gAMA", "pHYs", "cHRM"].includes(type) && n <= 32, 422);
    i = end + 4;
  }
  ensure(ended && chunks.length, 422);
  try {
    const pixels = inflateSync(Buffer.concat(chunks), { maxOutputLength: size });
    ensure(pixels.length === size, 422);
    for (let i = 0; i < size; i += row) ensure(pixels[i] < 5, 422);
  } catch {
    ensure(false, 422);
  }
}
export interface Storage {
  put(key: string, data: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
  discard(key: string): Promise<void>;
}
const run = process.env.RELAY_E2E_VAULT;
const folder = join(
  directory,
  process.env.RELAY_TARGET === "test"
    ? run
      ? "test-" + z.uuid().parse(run)
      : "test-vault"
    : "dev-vault",
);
async function path(key: string) {
  z.uuid().parse(key);
  await mkdir(folder, { recursive: true, mode: 0o700 });
  ensure((await lstat(folder)).isDirectory());
  return join(folder, key);
}
export const vault: Storage = {
  async put(key, data) {
    await writeFile(await path(key), data, { flag: "wx", mode: 0o600 });
  },
  async read(key) {
    const file = await open(await path(key), constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      return await file.readFile();
    } finally {
      await file.close();
    }
  },
  async discard(key) {
    await unlink(await path(key));
  },
};
