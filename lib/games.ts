import type { LucideIcon } from "lucide-react"
import { TrainFront, Wind, Cpu, Swords, Waves, Crosshair, Sparkles, PawPrint, Zap, Egg, Moon } from "lucide-react"

export type GameId = "hsr" | "genshin" | "zzz" | "hi3" | "wuwa" | "arknights" | "endfield" | "nexus" | "pokemon" | "evocreo" | "mhstories" | "evertale" | "limbus"

export type ImportProvider = "mihomo" | "enka-genshin" | "enka-zzz" | "none"

export interface BannerDef {
  id: string
  name: string
  short: string
  softPity: number
  hardPity: number
  // Whether this banner has a 50/50 (limited) mechanic
  limited: boolean
}

export interface GameDef {
  id: GameId
  name: string
  short: string
  icon: LucideIcon
  // terminology
  pullNoun: string // "Warp", "Wish", "Signal", "Supply"
  pullPlural: string // "Warps", "Wishes", "Signals", "Supplies"
  pullVerb: string // "warp", "wish"...
  currency: string // "Stellar Jade", "Primogems"...
  currencyPerPull: number // in-game currency cost of one pull
  // approximate USD value of one pull, derived from the best top-up bundle
  usdPerPull: number
  topRarity: 5
  // theme accent (hsl values applied via inline style / class)
  accent: string // hex for chips/badges
  banners: BannerDef[]
  importProvider: ImportProvider
  // example UID for the import placeholder
  uidPlaceholder: string
  uidLength: number
  // server data version label used in messaging
  blurb: string
}

export const GAMES: Record<GameId, GameDef> = {
  hsr: {
    id: "hsr",
    name: "Honkai: Star Rail",
    short: "Star Rail",
    icon: TrainFront,
    pullNoun: "Warp",
    pullPlural: "Warps",
    pullVerb: "warp",
    currency: "Stellar Jade",
    currencyPerPull: 160,
    usdPerPull: 1.93,
    topRarity: 5,
    accent: "#f5c542",
    importProvider: "mihomo",
    uidPlaceholder: "800333171",
    uidLength: 9,
    blurb: "Track warps across every banner and watch your pity climb.",
    banners: [
      { id: "character", name: "Character Event Warp", short: "Character", softPity: 74, hardPity: 90, limited: true },
      { id: "lightcone", name: "Light Cone Event Warp", short: "Light Cone", softPity: 64, hardPity: 80, limited: true },
      { id: "standard", name: "Stellar Warp", short: "Standard", softPity: 74, hardPity: 90, limited: false },
    ],
  },
  genshin: {
    id: "genshin",
    name: "Genshin Impact",
    short: "Genshin",
    icon: Wind,
    pullNoun: "Wish",
    pullPlural: "Wishes",
    pullVerb: "wish",
    currency: "Primogems",
    currencyPerPull: 160,
    usdPerPull: 1.93,
    topRarity: 5,
    accent: "#4fc3f7",
    importProvider: "enka-genshin",
    uidPlaceholder: "618285856",
    uidLength: 9,
    blurb: "Log wishes on every banner and master your pity counts.",
    banners: [
      { id: "character", name: "Character Event Wish", short: "Character", softPity: 74, hardPity: 90, limited: true },
      { id: "weapon", name: "Weapon Event Wish", short: "Weapon", softPity: 63, hardPity: 80, limited: true },
      { id: "standard", name: "Wanderlust Invocation", short: "Standard", softPity: 74, hardPity: 90, limited: false },
    ],
  },
  zzz: {
    id: "zzz",
    name: "Zenless Zone Zero",
    short: "ZZZ",
    icon: Cpu,
    pullNoun: "Signal",
    pullPlural: "Signals",
    pullVerb: "signal",
    currency: "Polychrome",
    currencyPerPull: 160,
    usdPerPull: 1.93,
    topRarity: 5,
    accent: "#ff7043",
    importProvider: "enka-zzz",
    uidPlaceholder: "1000000094",
    uidLength: 10,
    blurb: "Track Signal Searches across Agents, W-Engines, and Bangboo.",
    banners: [
      { id: "agent", name: "Exclusive Channel (Agent)", short: "Agent", softPity: 74, hardPity: 90, limited: true },
      { id: "wengine", name: "W-Engine Channel", short: "W-Engine", softPity: 64, hardPity: 80, limited: true },
      { id: "bangboo", name: "Bangboo Channel", short: "Bangboo", softPity: 64, hardPity: 80, limited: false },
      { id: "standard", name: "Stable Channel", short: "Standard", softPity: 74, hardPity: 90, limited: false },
    ],
  },
  hi3: {
    id: "hi3",
    name: "Honkai Impact 3rd",
    short: "Honkai 3rd",
    icon: Swords,
    pullNoun: "Supply",
    pullPlural: "Supplies",
    pullVerb: "supply",
    currency: "Crystals",
    currencyPerPull: 280,
    usdPerPull: 2.2,
    topRarity: 5,
    accent: "#ba68c8",
    importProvider: "none",
    uidPlaceholder: "manual only",
    uidLength: 0,
    blurb: "Manually track Expansion and Focused Supply pulls.",
    banners: [
      { id: "expansion", name: "Expansion Supply", short: "Expansion", softPity: 0, hardPity: 100, limited: true },
      { id: "focused", name: "Focused Supply", short: "Focused", softPity: 0, hardPity: 50, limited: true },
    ],
  },
  arknights: {
    id: "arknights",
    name: "Arknights",
    short: "Arknights",
    icon: Crosshair,
    pullNoun: "Headhunt",
    pullPlural: "Headhunts",
    pullVerb: "headhunt",
    currency: "Orundum",
    currencyPerPull: 600,
    usdPerPull: 1.5,
    topRarity: 5,
    accent: "#f59e0b",
    importProvider: "none",
    uidPlaceholder: "manual only",
    uidLength: 0,
    blurb: "Track Operator headhunting history and limited banners.",
    banners: [
      { id: "standard", name: "Standard Headhunting", short: "Standard", softPity: 50, hardPity: 100, limited: false },
      { id: "limited", name: "Limited Headhunting", short: "Limited", softPity: 50, hardPity: 100, limited: true },
    ],
  },
  endfield: {
    id: "endfield",
    name: "Arknights: Endfield",
    short: "Endfield",
    icon: Sparkles,
    pullNoun: "Headhunt",
    pullPlural: "Headhunts",
    pullVerb: "headhunt",
    currency: "Originium",
    currencyPerPull: 160,
    usdPerPull: 1.93,
    topRarity: 5,
    accent: "#38bdf8",
    importProvider: "none",
    uidPlaceholder: "manual only",
    uidLength: 0,
    blurb: "Keep Endfield recruitment history beside every other game.",
    banners: [
      { id: "character", name: "Featured Recruitment", short: "Featured", softPity: 70, hardPity: 90, limited: true },
      { id: "standard", name: "Standard Recruitment", short: "Standard", softPity: 70, hardPity: 90, limited: false },
    ],
  },
  wuwa: {
    id: "wuwa",
    name: "Wuthering Waves",
    short: "WuWa",
    icon: Waves,
    pullNoun: "Convene",
    pullPlural: "Convenes",
    pullVerb: "convene",
    currency: "Astrite",
    currencyPerPull: 160,
    usdPerPull: 1.93,
    topRarity: 5,
    accent: "#34d399",
    importProvider: "none",
    uidPlaceholder: "manual only",
    uidLength: 0,
    blurb: "Manually track Resonator and Weapon Convenes and watch your pity climb.",
    banners: [
      { id: "resonator", name: "Featured Resonator Convene", short: "Resonator", softPity: 66, hardPity: 80, limited: true },
      { id: "weapon", name: "Featured Weapon Convene", short: "Weapon", softPity: 66, hardPity: 80, limited: true },
      { id: "standard", name: "Standard Convene", short: "Standard", softPity: 66, hardPity: 80, limited: false },
    ],
  },
  nexus: {
    id: "nexus", name: "Honkai: Nexus Anima", short: "Nexus Anima", icon: PawPrint,
    pullNoun: "Pull", pullPlural: "Pulls", pullVerb: "pull", currency: "TBD", currencyPerPull: 160, usdPerPull: 1.93, topRarity: 5, accent: "#a78bfa", importProvider: "none", uidPlaceholder: "manual only", uidLength: 0,
    blurb: "HoYoverse creature-collector — track pulls manually until official history export exists. Pity rates to be confirmed at launch.",
    banners: [
      { id: "character", name: "Featured Banner", short: "Featured", softPity: 74, hardPity: 90, limited: true },
      { id: "standard", name: "Standard Banner", short: "Standard", softPity: 74, hardPity: 90, limited: false },
    ],
  },
  pokemon: {
    id: "pokemon", name: "Pokémon Masters EX", short: "Pokémon Masters", icon: Zap,
    pullNoun: "Scout", pullPlural: "Scouts", pullVerb: "scout", currency: "Gems", currencyPerPull: 300, usdPerPull: 2.0, topRarity: 5, accent: "#facc15", importProvider: "none", uidPlaceholder: "manual only", uidLength: 0,
    blurb: "Track Sync Pair scouts manually. Scout Points guarantee at 400 points (approx. 134 scouts on paid banners vary).",
    banners: [
      { id: "featured", name: "Featured Sync Pair Scout", short: "Featured", softPity: 0, hardPity: 134, limited: true },
      { id: "standard", name: "Standard Scout", short: "Standard", softPity: 0, hardPity: 134, limited: false },
    ],
  },
  evocreo: {
    id: "evocreo", name: "EvoCreo", short: "EvoCreo", icon: Egg,
    pullNoun: "Summon", pullPlural: "Summons", pullVerb: "summon", currency: "Crystals", currencyPerPull: 100, usdPerPull: 1.0, topRarity: 5, accent: "#4ade80", importProvider: "none", uidPlaceholder: "manual only", uidLength: 0,
    blurb: "Manually track Creo summons and collection pulls.",
    banners: [
      { id: "featured", name: "Featured Summon", short: "Featured", softPity: 0, hardPity: 100, limited: true },
      { id: "standard", name: "Standard Summon", short: "Standard", softPity: 0, hardPity: 100, limited: false },
    ],
  },
  mhstories: {
    id: "mhstories", name: "Monster Hunter Stories", short: "MH Stories", icon: PawPrint,
    pullNoun: "Pull", pullPlural: "Pulls", pullVerb: "pull", currency: "Tickets", currencyPerPull: 1, usdPerPull: 1.0, topRarity: 5, accent: "#fb923c", importProvider: "none", uidPlaceholder: "manual only", uidLength: 0,
    blurb: "Manually track Monstie / egg pulls and rare dens.",
    banners: [
      { id: "featured", name: "Featured Pull", short: "Featured", softPity: 0, hardPity: 100, limited: true },
      { id: "standard", name: "Standard Pull", short: "Standard", softPity: 0, hardPity: 100, limited: false },
    ],
  },
  evertale: {
    id: "evertale", name: "Evertale", short: "Evertale", icon: Sparkles,
    pullNoun: "Summon", pullPlural: "Summons", pullVerb: "summon", currency: "Soul Stones", currencyPerPull: 100, usdPerPull: 1.5, topRarity: 5, accent: "#38bdf8", importProvider: "none", uidPlaceholder: "manual only", uidLength: 0,
    blurb: "Manually track SSR summons; pity/spark varies by banner, confirm in-game.",
    banners: [
      { id: "featured", name: "Featured Summon", short: "Featured", softPity: 0, hardPity: 200, limited: true },
      { id: "standard", name: "Standard Summon", short: "Standard", softPity: 0, hardPity: 200, limited: false },
    ],
  },
  limbus: {
    id: "limbus", name: "Limbus Company", short: "Limbus", icon: Moon,
    pullNoun: "Extraction", pullPlural: "Extractions", pullVerb: "extract", currency: "Lunacy", currencyPerPull: 130, usdPerPull: 1.3, topRarity: 5, accent: "#e11d48", importProvider: "none", uidPlaceholder: "manual only", uidLength: 0,
    blurb: "Manually track Identity/E.G.O extractions. No hard pity — spark via shards (200 shards for featured).",
    banners: [
      { id: "identity", name: "Identity Extraction", short: "Identity", softPity: 0, hardPity: 200, limited: true },
      { id: "standard", name: "Standard Extraction", short: "Standard", softPity: 0, hardPity: 200, limited: false },
    ],
  },
}

export const GAME_LIST: GameDef[] = [GAMES.hsr, GAMES.genshin, GAMES.zzz, GAMES.hi3, GAMES.wuwa, GAMES.arknights, GAMES.endfield, GAMES.nexus, GAMES.pokemon, GAMES.evocreo, GAMES.mhstories, GAMES.evertale, GAMES.limbus]

export const GAME_IDS: GameId[] = ["hsr", "genshin", "zzz", "hi3", "wuwa", "arknights", "endfield", "nexus", "pokemon", "evocreo", "mhstories", "evertale", "limbus"]

export function isGameId(v: string): v is GameId {
  return (GAME_IDS as string[]).includes(v)
}

export function getGame(id: string): GameDef {
  return isGameId(id) ? GAMES[id] : GAMES.hsr
}

export function getBanner(gameId: GameId, bannerId: string): BannerDef | undefined {
  return GAMES[gameId].banners.find((b) => b.id === bannerId)
}
