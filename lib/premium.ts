// Central config for the Supporter unlock. Primary flow is live PayPal
// checkout (/api/paypal/order -> capture -> auto-unlock); receipt upload
// in the paywall dialog is only a manual fallback.
export const PREMIUM_ROUTES = ["/calculator", "/forecast", "/todo", "/timeline", "/database"] as const
export function isPremium(slug: string): boolean {
  const path = slug.startsWith("/") ? slug : `/${slug}`
  return (PREMIUM_ROUTES as readonly string[]).includes(path)
}
export interface PremiumFeature { title: string; detail: string }
export const PREMIUM_FEATURES: PremiumFeature[] = [
  { title: "Pull Calculator", detail: "Plan exactly how many pulls and how much currency you need to hit any banner with 90% confidence." },
  { title: "Banner Forecasting", detail: "Project your odds week by week from your live pity and planned pull income — with exact 50/50 and guarantee modeling." },
  { title: "Pull Database", detail: "Full searchable pull history with per-5-star pity, banner filters and export." },
  { title: "Todo List", detail: "Track dailies, weeklies, and farming goals across every supported game in one place." },
  { title: "Timeline", detail: "A full chronological history of every 5★, with pity and 50/50 outcomes visualized." },
  { title: "UIGF / Excel export", detail: "Export your entire history to UIGF v4.0 or CSV for backups and cross-tool sync." },
  { title: "Priority everything", detail: "Support a solo dev and keep the archive ad-free and independent." },
]
export const SUPPORTER_PERK_BLURB =
  "Supporter unlocks the Calculator, Forecast, Pull Database, Todo List, Timeline, and full data export — and keeps Astral Warp Archive running."
