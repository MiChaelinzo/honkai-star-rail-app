import "server-only"
import { createHash } from "crypto"
import { headers } from "next/headers"
import { consumeRateLimit } from "./db"

// Serverless-safe fixed-window rate limiting backed by TiDB (in-memory
// counters would reset per instance). Keys are hashed: raw IPs/emails are
// never stored. Fails open on DB errors so a limiter fault cannot lock
// legitimate users out (the underlying actions need the DB anyway).
function hashKey(scope: string, identifier: string): string {
  return createHash("sha256").update(`${scope}:${identifier}`).digest("hex")
}

export async function clientIp(request?: Request): Promise<string> {
  const h = request ? request.headers : await headers()
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim()
  return fwd || h.get("x-real-ip") || "unknown"
}

/** Returns true when the caller is within the limit. */
export async function withinRateLimit(
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  try {
    const count = await consumeRateLimit(hashKey(scope, identifier), windowMs)
    return count <= limit
  } catch {
    return true
  }
}

export async function withinIpRateLimit(
  scope: string,
  limit: number,
  windowMs: number,
  request?: Request,
  extraIdentifier = "",
): Promise<boolean> {
  const ip = await clientIp(request)
  return withinRateLimit(scope, extraIdentifier ? `${ip}|${extraIdentifier}` : ip, limit, windowMs)
}
