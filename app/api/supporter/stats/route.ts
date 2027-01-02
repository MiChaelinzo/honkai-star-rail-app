import { NextResponse } from "next/server"
import { supporterStats } from "@/lib/db"

// Revalidate at most once a minute so polling cannot hammer TiDB.
export const revalidate = 60

// Aggregate counts only (no emails/codes) so the daily supporter watch can
// detect new supporters without any secret.
export async function GET() {
  try {
    const stats = await supporterStats()
    return NextResponse.json(
      { ok: true, ...stats, latestAt: stats.latestAt ? new Date(stats.latestAt).toISOString() : null },
      // Aggregate-only and public: let the CDN absorb polling/abuse.
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
    )
  } catch {
    return NextResponse.json({ ok: false, error: "stats unavailable" }, { status: 503 })
  }
}
