import mysql from "mysql2/promise"
import type {
  User, Session, WarpRecord, BannerType, Pull, UserStats, GameProfile,
  TodoItem, Activity, ReceiptSubmission, SupporterStatus,
} from "./types"
import { GAME_IDS, type GameId } from "./games"

// TiDB (MySQL-compatible) single-table KV store, replacing AWS DynamoDB
// after the AWS free plan closed. Same PK/SK design, JSON payload per row.
// Env: DB_HOST, DB_USER, DB_PASSWORD, DB_NAME (same TiDB cluster as SKYWATCH).
export const TABLE_NAME = "astral_kv"

let pool: mysql.Pool | null = null
let tableReady: Promise<void> | null = null

function getPool(): mysql.Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST, port: 4000, user: process.env.DB_USER,
      password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
      ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true },
      connectionLimit: 5, connectTimeout: 10000,
    })
  }
  return pool
}

async function ensureTable(): Promise<void> {
  if (!tableReady) {
    tableReady = getPool().query(
      `CREATE TABLE IF NOT EXISTS astral_kv (
         pk VARCHAR(255) NOT NULL, sk VARCHAR(255) NOT NULL,
         data JSON NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
         PRIMARY KEY (pk, sk), INDEX idx_pk (pk))`
    ).then(() => undefined).catch((e) => { tableReady = null; throw e })
  }
  return tableReady
}

type Item = Record<string, any>

async function kvGet(pk: string, sk: string): Promise<Item | null> {
  await ensureTable()
  const [rows] = await getPool().query("SELECT data FROM astral_kv WHERE pk = ? AND sk = ? LIMIT 1", [pk, sk])
  const row = (rows as any[])[0]
  if (!row) return null
  return typeof row.data === "string" ? JSON.parse(row.data) : row.data
}

async function kvPut(item: Item, conditionNotExists = false): Promise<void> {
  await ensureTable()
  const { PK, SK, ...rest } = item
  const data = JSON.stringify({ PK, SK, ...rest })
  if (conditionNotExists) {
    const [res] = await getPool().query(
      "INSERT IGNORE INTO astral_kv (pk, sk, data) VALUES (?, ?, ?)", [PK, SK, data])
    if ((res as any).affectedRows === 0) throw new Error("ConditionalCheckFailedException")
    return
  }
  await getPool().query(
    "INSERT INTO astral_kv (pk, sk, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)",
    [PK, SK, data])
}

async function kvDelete(pk: string, sk: string): Promise<void> {
  await ensureTable()
  await getPool().query("DELETE FROM astral_kv WHERE pk = ? AND sk = ?", [pk, sk])
}

async function kvQuery(pk: string, skPrefix?: string, reverse = false): Promise<Item[]> {
  await ensureTable()
  const [rows] = skPrefix
    ? await getPool().query(
        `SELECT data FROM astral_kv WHERE pk = ? AND sk LIKE ? ORDER BY sk ${reverse ? "DESC" : "ASC"}`,
        [pk, `${skPrefix}%`])
    : await getPool().query(
        `SELECT data FROM astral_kv WHERE pk = ? ORDER BY sk ${reverse ? "DESC" : "ASC"}`, [pk])
  return (rows as any[]).map((r) => (typeof r.data === "string" ? JSON.parse(r.data) : r.data))
}

async function kvUpdate(pk: string, sk: string, fields: Item): Promise<void> {
  const existing = (await kvGet(pk, sk)) || { PK: pk, SK: sk }
  await kvPut({ ...existing, ...fields, PK: pk, SK: sk })
}

const userPk = (email: string) => `USER#${email.toLowerCase()}`
const sessionPk = (token: string) => `SESSION#${token}`
const warpSk = (game: GameId, banner: BannerType) => `WARP#${game}#${banner}`
const warpPrefix = (game: GameId) => `WARP#${game}#`
const gameProfileSk = (game: GameId) => `GAMEPROFILE#${game}`
const lbPk = (game: GameId) => `LEADERBOARD#${game}`
const lbSk = (email: string) => `USER#${email.toLowerCase()}`
const RECEIPTS_PK = "RECEIPTS"
const SUPPORTER_EVENTS_PK = "SUPPORTER_EVENTS"
// Sorts newest-last by submission time; querying then reversing gives newest-first.
const receiptSk = (submittedAt: number, id: string) => `RECEIPT#${String(submittedAt).padStart(15, "0")}#${id}`

/* ---------- users ---------- */
export async function getUserByEmail(email: string): Promise<User | null> {
  const res = { Item: await kvGet(userPk(email), "PROFILE") }
  return (res.Item as User) || null
}

export async function createUser(user: User): Promise<void> {
  await kvPut({ PK: userPk(user.email), SK: "PROFILE", ...user }, true)
}

export async function updateUserGameUid(email: string, game: GameId, uid: string): Promise<void> {
  const user = await getUserByEmail(email)
  if (!user) return
  await kvUpdate(userPk(email), "PROFILE", { uids: { ...(user.uids ?? {}), [game]: uid } })
}

/* ---------- todos (one item per user, stored as a list) ---------- */
export async function getTodos(email: string): Promise<TodoItem[]> {
  const res = { Item: await kvGet(userPk(email), "TODOS") }
  return ((res.Item?.items as TodoItem[]) ?? []).sort((a, b) => a.createdAt - b.createdAt)
}

export async function saveTodos(email: string, items: TodoItem[]): Promise<void> {
  await kvPut({ PK: userPk(email), SK: "TODOS", items, updatedAt: Date.now() })
}

/* ---------- activity / visit streaks (one row per user, SK = ACTIVITY) ---------- */
function utcDay(ts = Date.now()): string {
  return new Date(ts).toISOString().slice(0, 10) // YYYY-MM-DD
}

function daysBetween(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)
  return Math.round(ms / 86_400_000)
}

export async function getActivity(email: string): Promise<Activity | null> {
  const res = { Item: await kvGet(userPk(email), "ACTIVITY") }
  if (!res.Item) return null
  const { PK, SK, ...activity } = res.Item as Activity & { PK: string; SK: string }
  return activity as Activity
}

/**
 * Records that the user is active today and updates their visit streak.
 * Idempotent within a single UTC day. A gap of exactly one day extends the
 * streak; any larger gap resets it to 1.
 */
export async function recordDailyVisit(email: string): Promise<Activity> {
  const today = utcDay()
  const existing = await getActivity(email)

  let next: Activity
  if (!existing) {
    next = { lastActiveDay: today, currentStreak: 1, longestStreak: 1, totalDays: 1, updatedAt: Date.now() }
  } else if (existing.lastActiveDay === today) {
    return existing // already counted today
  } else {
    const gap = daysBetween(existing.lastActiveDay, today)
    const currentStreak = gap === 1 ? existing.currentStreak + 1 : 1
    next = {
      lastActiveDay: today,
      currentStreak,
      longestStreak: Math.max(existing.longestStreak, currentStreak),
      totalDays: existing.totalDays + 1,
      updatedAt: Date.now(),
    }
  }

  await kvPut({ PK: userPk(email), SK: "ACTIVITY", ...next })
  return next
}

export async function setSupporter(
  email: string,
  isSupporter: boolean,
  status: SupporterStatus = isSupporter ? "approved" : "none",
): Promise<void> {
  await kvUpdate(userPk(email), "PROFILE", { isSupporter, supporterStatus: status, supporterSince: isSupporter ? Date.now() : 0 })
}

/* ---------- supporter receipts (admin-reviewed premium) ---------- */
export async function createReceipt(receipt: ReceiptSubmission): Promise<void> {
  await kvPut({ PK: RECEIPTS_PK, SK: receiptSk(receipt.submittedAt, receipt.id), ...receipt })
}

// Newest-first list of all receipts (admin view).
export async function listReceipts(): Promise<ReceiptSubmission[]> {
  const res = { Items: await kvQuery(RECEIPTS_PK, "RECEIPT#", true) }
  return (res.Items as ReceiptSubmission[]) || []
}

export async function getReceipt(submittedAt: number, id: string): Promise<ReceiptSubmission | null> {
  const res = { Item: await kvGet(RECEIPTS_PK, receiptSk(submittedAt, id)) }
  return (res.Item as ReceiptSubmission) || null
}

export async function updateReceiptStatus(
  submittedAt: number,
  id: string,
  status: SupporterStatus,
  reviewedBy: string,
  reviewNote?: string,
): Promise<void> {
  await kvUpdate(RECEIPTS_PK, receiptSk(submittedAt, id), { status, reviewedAt: Date.now(), reviewedBy, reviewNote: reviewNote ?? "" })
}

/* ---------- public game profiles (cached from Mihomo / Enka) ---------- */
export async function saveGameProfile(email: string, profile: GameProfile): Promise<void> {
  await kvPut({ PK: userPk(email), SK: gameProfileSk(profile.gameId), ...profile })
}

export async function getGameProfile(email: string, game: GameId): Promise<GameProfile | null> {
  const res = { Item: await kvGet(userPk(email), gameProfileSk(game)) }
  if (!res.Item) return null
  const { PK, SK, ...profile } = res.Item as GameProfile & { PK: string; SK: string }
  return profile as GameProfile
}

/* ---------- sessions ---------- */
export async function createSession(token: string, userId: string, expiresAt: number): Promise<void> {
  const session: Session = { id: token, userId, expiresAt }
  await kvPut({ PK: sessionPk(token), SK: "SESSION", ...session })
}

export async function getSession(token: string): Promise<Session | null> {
  const res = { Item: await kvGet(sessionPk(token), "SESSION") }
  const session = res.Item as Session | undefined
  if (!session) return null
  if (session.expiresAt < Date.now()) {
    await deleteSession(token)
    return null
  }
  return session
}

export async function deleteSession(token: string): Promise<void> {
  await kvDelete(sessionPk(token), "SESSION")
}

/* ---------- warps (game-scoped) ---------- */
export async function getWarpRecord(email: string, game: GameId, banner: BannerType): Promise<WarpRecord> {
  const res = { Item: await kvGet(userPk(email), warpSk(game, banner)) }
  const rec = res.Item as WarpRecord | undefined
  return (
    rec || {
      id: `${userPk(email)}#${game}#${banner}`,
      userId: email.toLowerCase(),
      gameId: game,
      bannerType: banner,
      pulls: [],
      updatedAt: 0,
    }
  )
}

export async function getGameWarpRecords(email: string, game: GameId): Promise<WarpRecord[]> {
  return (await kvQuery(userPk(email), warpPrefix(game))) as WarpRecord[]
}

export async function saveWarpRecord(rec: WarpRecord): Promise<void> {
  await kvPut({ PK: userPk(rec.userId), SK: warpSk(rec.gameId, rec.bannerType), ...rec, updatedAt: Date.now() })
}

export async function deleteWarpRecord(email: string, game: GameId, banner: BannerType): Promise<void> {
  await kvDelete(userPk(email), warpSk(game, banner))
}

export async function deleteUserStats(email: string, game: GameId): Promise<void> {
  await kvDelete(lbPk(game), lbSk(email))
}

export async function clearGameData(email: string, game: GameId): Promise<number> {
  const records = await getGameWarpRecords(email, game)
  await Promise.all(records.map((r) => deleteWarpRecord(email, game, r.bannerType)))
  await deleteUserStats(email, game)
  return records.length
}

export async function addPulls(email: string, game: GameId, banner: BannerType, newPulls: Pull[]): Promise<WarpRecord> {
  const rec = await getWarpRecord(email, game, banner)
  rec.pulls = [...newPulls, ...rec.pulls]
  rec.userId = email.toLowerCase(); rec.gameId = game; rec.updatedAt = Date.now()
  await saveWarpRecord(rec)
  return rec
}

export async function mergePulls(email: string, game: GameId, banner: BannerType, incoming: Pull[]): Promise<number> {
  const rec = await getWarpRecord(email, game, banner)
  const seen = new Set(rec.pulls.map((p) => p.id))
  const fresh = incoming.filter((p) => !seen.has(p.id))
  if (fresh.length === 0) return 0
  rec.pulls = [...fresh, ...rec.pulls].sort((a, b) => b.pulledAt - a.pulledAt)
  rec.userId = email.toLowerCase(); rec.gameId = game; rec.updatedAt = Date.now()
  await saveWarpRecord(rec)
  return fresh.length
}

export async function saveUserStats(stats: UserStats): Promise<void> {
  await kvPut({ PK: lbPk(stats.gameId), SK: lbSk(stats.email), ...stats })
}

export async function getGameLeaderboard(game: GameId): Promise<UserStats[]> {
  return (await kvQuery(lbPk(game))) as UserStats[]
}

// Aggregate every game's leaderboard partition (used for global landing-page totals).
export async function getAllUserStats(): Promise<UserStats[]> {
  const perGame = await Promise.all(GAME_IDS.map((g) => getGameLeaderboard(g)))
  return perGame.flat()
}

// Idempotent demo seeding: writes a batch of demo trailblazers into a game's
// leaderboard partition only if it has fewer than the expected demo count.
export async function seedGameStatsIfEmpty(game: GameId, demo: UserStats[]): Promise<void> {
  const existing = await getGameLeaderboard(game)
  const realCount = existing.filter((u) => !u.email.startsWith("demo+")).length
  const demoCount = existing.filter((u) => u.email.startsWith("demo+")).length
  // Seed once: only if no demo rows are present yet for this game.
  if (demoCount > 0 || realCount > 50) return
  await Promise.all(demo.map((u) => saveUserStats(u)))
}

/** A single user's denormalized stats row for one game (or null). */
export async function getUserStats(email: string, game: GameId): Promise<UserStats | null> {
  const res = { Item: await kvGet(lbPk(game), lbSk(email)) }
  if (!res.Item) return null
  const { PK, SK, ...stats } = res.Item as UserStats & { PK: string; SK: string }
  return stats as UserStats
}

export interface Percentiles {
  totalPlayers: number
  luck: number // % of players this user is luckier than (0-100)
  pulls: number
  fiveStars: number
  rankLuck: number // 1-indexed rank by luck score
}

/**
 * Community percentile ranking for a user within one game, computed from the
 * game's leaderboard partition (a single Query — scales as the board is the
 * one partition we already read for rankings).
 */
export async function getPercentiles(email: string, game: GameId): Promise<Percentiles | null> {
  const board = (await getGameLeaderboard(game)).filter((u) => u.totalPulls > 0)
  const me = board.find((u) => u.email.toLowerCase() === email.toLowerCase())
  if (!me || board.length === 0) return null
  const n = board.length
  const pct = (count: number) => Math.round((count / n) * 100)
  const luckierThan = board.filter((u) => u.luckyScore < me.luckyScore).length
  const morePulls = board.filter((u) => u.totalPulls < me.totalPulls).length
  const moreFives = board.filter((u) => u.fiveStars < me.fiveStars).length
  const rankLuck = board.filter((u) => u.luckyScore > me.luckyScore).length + 1
  return {
    totalPlayers: n,
    luck: pct(luckierThan),
    pulls: pct(morePulls),
    fiveStars: pct(moreFives),
    rankLuck,
  }
}

/** Look up a public stats row by in-game UID for a game (for shareable profiles). */
export async function getStatsByUid(game: GameId, uid: string): Promise<UserStats | null> {
  const board = await getGameLeaderboard(game)
  return board.find((u) => u.uid === uid) ?? null
}


/* ---------- supporter payment tracking (PayPal capture + webhook) ---------- */
export type SupporterEvent = {
  id: string; kind: string; email?: string; orderId?: string; captureId?: string
  amount?: string; currency?: string; live: boolean; createdAt: number
}
// Idempotent by event id (order/capture/webhook id), so capture + webhook
// for the same payment never double-count.
export async function recordSupporterEvent(event: SupporterEvent): Promise<boolean> {
  try {
    await kvPut({ PK: SUPPORTER_EVENTS_PK, SK: `EVENT#${event.id}`, ...event }, true)
    return true
  } catch { return false }
}
export async function supporterStats(): Promise<{ total: number; live: number; latestAt: number | null }> {
  const items = (await kvQuery(SUPPORTER_EVENTS_PK, "EVENT#")) as unknown as SupporterEvent[]
  const paid = items.filter((e) => e.kind === "capture_completed" || e.kind === "webhook_capture_completed")
  return {
    total: paid.length,
    live: paid.filter((e) => e.live).length,
    latestAt: paid.length ? Math.max(...paid.map((e) => e.createdAt || 0)) : null,
  }
}

/* ---------- rate limiting (fixed window, TiDB-backed) ---------- */
let rateTableReady: Promise<void> | null = null
function ensureRateTable(): Promise<void> {
  if (!rateTableReady) {
    rateTableReady = getPool().query(
      `CREATE TABLE IF NOT EXISTS astral_rate_limits (
         rl_key VARCHAR(64) NOT NULL PRIMARY KEY,
         window_start BIGINT NOT NULL,
         hit_count INT NOT NULL DEFAULT 0)`
    ).then(() => undefined).catch((e) => { rateTableReady = null; throw e })
  }
  return rateTableReady
}

/** Atomically increments the counter for a hashed key; returns the new count. */
export async function consumeRateLimit(hashedKey: string, windowMs: number): Promise<number> {
  await ensureRateTable()
  const windowStart = Math.floor(Date.now() / windowMs) * windowMs
  await getPool().query(
    `INSERT INTO astral_rate_limits (rl_key, window_start, hit_count) VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE
       hit_count = IF(window_start = VALUES(window_start), hit_count + 1, 1),
       window_start = VALUES(window_start)`,
    [hashedKey, windowStart])
  const [rows] = await getPool().query(
    "SELECT hit_count FROM astral_rate_limits WHERE rl_key = ? AND window_start = ? LIMIT 1",
    [hashedKey, windowStart])
  const row = (rows as any[])[0]
  return row ? Number(row.hit_count) : 1
}
