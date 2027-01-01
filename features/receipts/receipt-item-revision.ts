import { createHash } from "node:crypto";

export function receiptItemRevision(items: unknown) {
  return createHash("sha256").update(JSON.stringify(items ?? null)).digest("hex");
}
