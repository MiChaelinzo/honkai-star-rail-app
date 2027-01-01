"use client"
import { useState } from "react"
import Link from "next/link"

const GAMES = [
  { id: "hsr", name: "Honkai: Star Rail", uigf: "hkrpg" },
  { id: "genshin", name: "Genshin Impact", uigf: "hk4e" },
  { id: "zzz", name: "Zenless Zone Zero", uigf: "nap" },
]

function extractPulls(json: any, uigfKey: string): any[] {
  if (Array.isArray(json)) return json
  if (Array.isArray(json?.list)) return json.list
  const section = json?.[uigfKey]
  if (Array.isArray(section)) return section.flatMap((a: any) => a?.list || [])
  if (Array.isArray(section?.list)) return section.list
  // UIGF v4: { hk4e: [{uid, list:[...]}] } handled above; SRGF {info,list}
  return []
}

export default function ImportPage() {
  const [game, setGame] = useState("hsr")
  const [url, setUrl] = useState("")
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState(false)

  async function post(payload: any) {
    setBusy(true); setMsg("")
    try {
      const res = await fetch("/api/import/gacha", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) setMsg(data.error || "Import failed.")
      else setMsg(`Imported ${data.added} new pulls (${data.total} found, duplicates skipped).`)
    } catch { setMsg("Network error — try again.") }
    setBusy(false)
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return
    try {
      const json = JSON.parse(await file.text())
      const key = GAMES.find((g) => g.id === game)!.uigf
      const pulls = extractPulls(json, key)
      if (!pulls.length) { setMsg("No pulls for selected game in that file. Check game selection / UIGF section."); return }
      await post({ game, pulls })
    } catch { setMsg("Could not read that JSON file.") }
  }

  return (
    <main className="starfield flex min-h-dvh flex-col items-center px-4 py-12">
      <Link href="/dashboard" className="mb-6 text-sm underline">← Dashboard</Link>
      <div className="w-full max-w-xl rounded-lg border border-border/60 bg-card/80 p-6 backdrop-blur">
        <h1 className="font-heading text-2xl font-semibold">Import pull history</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Official HoYoverse history only. Open pull history in-game first so a fresh link is generated.
          Your authkey link is used once on our server to fetch records, never stored. It expires in about 24 hours and only reads history — it cannot log in or spend.
          History window: about 6 months (Genshin up to 1 year). Older pulls only survive if previously exported.
        </p>
        <label className="mt-4 block text-sm font-medium">Game</label>
        <select value={game} onChange={(e) => setGame(e.target.value)} className="mt-1 w-full rounded-md border bg-background px-3 py-2">
          {GAMES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <label className="mt-4 block text-sm font-medium">Paste history URL</label>
        <textarea value={url} onChange={(e) => setUrl(e.target.value)} rows={4} placeholder="https://…hoyoverse.com/…authkey=…" className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm" />
        <button disabled={busy || !url.trim()} onClick={() => post({ game, url })} className="mt-3 w-full rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-50">
          {busy ? "Importing…" : "Import from URL"}
        </button>
        <div className="my-5 text-center text-sm text-muted-foreground">or</div>
        <label className="block text-sm font-medium">Upload UIGF / SRGF JSON export</label>
        <input type="file" accept=".json,application/json" onChange={onFile} className="mt-2 w-full text-sm" />
        <p className="mt-3 text-xs text-muted-foreground">
          How to get the URL (PC): open history in-game, then run a local cache-reading helper (e.g. Starward / paimon.moe / pom.moe / rng.moe instructions) — it copies the link from the game cache on your PC. We never ask for your HoYoverse password.
          HI3, WuWa, Arknights and Endfield have no official history API like this, so they stay manual for now.
        </p>
        {msg && <p className="mt-4 rounded-md border px-3 py-2 text-sm">{msg}</p>}
      </div>
    </main>
  )
}
