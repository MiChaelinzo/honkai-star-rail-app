import { NextResponse } from "next/server"
import { supporterStats } from "@/lib/db"

// Aggregate counts only (no emails/codes) so the daily supporter watch can
// detect new supporters without any secret.
export async function GET() {
  try {
    const stats = await supporterStats()
    return NextResponse.json({ ok: true, ...stats, latestAt: stats.latestAt ? new Date(stats.latestAt).toISOString() : null })
  } catch {
    return NextResponse.json({ ok: false, error: "stats unavailable" }, { status: 503 })
  }
}
