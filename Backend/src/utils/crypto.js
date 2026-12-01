import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const sha256 = (value) => createHash("sha256").update(String(value)).digest("hex");

/** Salted with the customer auth secret so hashes cannot be reversed with a rainbow table of IPs. */
export function hashIp(ip, salt) {
  return sha256(`${salt}:ip:${ip}`).slice(0, 40);
}

export function hmacSha256(secret, payload) {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Strong random password for staff invites (shown once). */
export function strongTempPassword() {
  return `${randomBytes(12).toString("base64url")}-${randomBytes(4).toString("hex")}`;
}

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}
