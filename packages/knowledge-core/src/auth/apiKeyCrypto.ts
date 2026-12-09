import { createHash, timingSafeEqual } from "node:crypto";

export function hashApiKey(rawKey: string, pepper: string): string {
  return createHash("sha256")
    .update(`${pepper}:${rawKey}`)
    .digest("hex");
}

export function safeCompareHashes(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}