import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { mergePulls } from "@/lib/db"
import type { GameId } from "@/lib/games"
import type { Pull } from "@/lib/types"
import { withinRateLimit } from "@/lib/rate-limit"

export const runtime = "nodejs"
export const maxDuration = 60

const ENDPOINTS: Partial<Record<GameId, string>> = {
  hsr: "https://public-operation-hkrpg-sg.hoyoverse.com/common/gacha_record/api/getGachaLog",
  genshin: "https://public-operation-hk4e-sg.hoyoverse.com/gacha_info/api/getGachaLog",
  zzz: "https://public-operation-nap-sg.hoyoverse.com/common/gacha_record/api/getGachaLog",
}
const TYPES: Partial<Record<GameId, Record<string, string>>> = {
  hsr: { "1": "standard", "2": "standard", "11": "character", "12": "lightcone", "21": "character", "22": "lightcone" },
  genshin: { "100": "standard", "200": "standard", "301": "character", "400": "character", "302": "weapon", "500": "standard" },
  zzz: { "1": "standard", "2": "agent", "3": "wengine", "5": "bangboo" },
}

const ALLOWED_PARAMS = [
  "authkey", "authkey_ver", "sign_type", "auth_appid", "init_type",
  "gacha_id", "timestamp", "lang", "device_type", "game_version",
  "plat_type", "region", "game_biz", "default_gacha_type",
]

function toPull(raw: any, game: GameId, banner: string): Pull | null {
  const name = String(raw?.name || raw?.item_name || "").trim().slice(0, 100)
  if (!name) return null
  const rarityNum = Number(raw?.rank_type || raw?.rarity || 3)
  const rarity = (rarityNum >= 5 ? 5 : rarityNum === 4 ? 4 : 3) as 3 | 4 | 5
  const itemType = String(raw?.item_type || raw?.type || "")
  const type = /weapon|light cone|w-engine/i.test(itemType) ? "weapon" : "character"
  const timeRaw = raw?.time || raw?.pulledAt || raw?.timestamp
  const parsedAt = typeof timeRaw === "number" ? timeRaw : Date.parse(String(timeRaw).replace(" ", "T")) || Date.now()
  const pulledAt = Math.min(Math.max(parsedAt, Date.UTC(2000, 0, 1)), Date.now() + 86_400_000)
  const id = String(raw?.id || `${game}-${banner}-${pulledAt}-${name}-${raw?.gacha_type || ""}`).slice(0, 128)
  return { id, name, rarity, type, pulledAt }
}

async function importPulls(email: string, game: GameId, grouped: Record<string, Pull[]>) {
  let added = 0, total = 0
  const byBanner: Record<string, number> = {}
  for (const [banner, pulls] of Object.entries(grouped)) {
    total += pulls.length
    const n = await mergePulls(email, game, banner, pulls)
    byBanner[banner] = n
    added += n
  }
  return { added, total, byBanner }
}

export async function POST(req: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 })
  if (!(await withinRateLimit("gacha-import", user.email.toLowerCase(), 10, 60 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many imports. Please try again later." }, { status: 429 })
  }
  if (Number(req.headers.get("content-length") || 0) > 10 * 1024 * 1024) {
    return NextResponse.json({ error: "Import payload is too large." }, { status: 413 })
  }
  const body = await req.json().catch(() => null)
  const game = body?.game as GameId
  if (!game || !TYPES[game]) return NextResponse.json({ error: "Choose HSR, Genshin, or ZZZ. HI3/WuWa/Arknights/Endfield have no official history API — manual/UIGF only where supported." }, { status: 400 })

  // UIGF / normalized pulls from client file parse
  if (Array.isArray(body?.pulls)) {
    const grouped: Record<string, Pull[]> = {}
    for (const raw of body.pulls.slice(0, 20000)) {
      const allowedBanners = new Set(Object.values(TYPES[game]!))
      const banner = TYPES[game]![String(raw?.gacha_type)] ||
        (allowedBanners.has(String(raw?.banner)) ? String(raw.banner) : "standard")
      const p = toPull(raw, game, banner)
      if (p) (grouped[banner] ||= []).push(p)
    }
    if (!Object.keys(grouped).length) return NextResponse.json({ error: "No pulls found in file for this game." }, { status: 400 })
    return NextResponse.json({ ok: true, ...(await importPulls(user.email, game, grouped)) })
  }

  // Paste-URL: authkey is used once server-side, never stored or logged.
  const urlText = String(body?.url || "").trim().slice(0, 8192)
  let pasted: URL
  try { pasted = new URL(urlText) } catch { return NextResponse.json({ error: "Paste the full history URL from the game." }, { status: 400 }) }
  if (!pasted.searchParams.get("authkey")) return NextResponse.json({ error: "URL has no authkey — open pull history in-game first, then copy a fresh link (expires ~24h)." }, { status: 400 })

  const grouped: Record<string, Pull[]> = {}
  for (const gachaType of Object.keys(TYPES[game]!)) {
    let endId = ""
    for (let page = 1; page <= 100; page++) {
      const u = new URL(ENDPOINTS[game]!)
      for (const name of ALLOWED_PARAMS) {
        const v = pasted.searchParams.get(name)
        if (v !== null && v.length <= 4096) u.searchParams.set(name, v)
      }
      u.searchParams.set("gacha_type", gachaType)
      u.searchParams.set("page", String(page))
      u.searchParams.set("size", "20")
      u.searchParams.set("end_id", endId)
      if (!u.searchParams.get("lang")) u.searchParams.set("lang", "en")
      const res = await fetch(u.toString(), {
        headers: { "User-Agent": "Mozilla/5.0" },
        redirect: "error",
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      }).catch(() => null)
      if (!res) break
      const json: any = await res.json().catch(() => null)
      const list = json?.data?.list
      if (!Array.isArray(list) || list.length === 0) break
      const banner = TYPES[game]![gachaType]
      for (const raw of list) { const p = toPull(raw, game, banner); if (p) (grouped[banner] ||= []).push(p) }
      endId = String(list[list.length - 1]?.id || "")
      if (!endId || list.length < 20) break
      await new Promise((r) => setTimeout(r, 250))
    }
  }
  if (!Object.keys(grouped).length) return NextResponse.json({ error: "HoYoverse returned no records. Link may be expired, wrong game/region, or history empty. Open history in-game and paste a fresh link." }, { status: 400 })
  return NextResponse.json({ ok: true, ...(await importPulls(user.email, game, grouped)) })
}
