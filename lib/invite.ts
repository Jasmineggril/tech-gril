import "server-only";
import { createHash, randomBytes } from "node:crypto";
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const newToken = () => randomBytes(24).toString("base64url");
