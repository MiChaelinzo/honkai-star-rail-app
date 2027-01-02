"use server"

import { redirect } from "next/navigation"
import { createUser, getUserByEmail, saveUserStats, saveGameProfile } from "@/lib/db"
import { hashPassword, verifyPassword, startSession, endSession } from "@/lib/auth"
import { buildUserStats } from "@/lib/warp-stats"
import { fetchProfile, validateUid } from "@/lib/profile"
import { GAME_IDS } from "@/lib/games"
import { withinIpRateLimit, withinRateLimit } from "@/lib/rate-limit"

export type AuthState = { error?: string } | undefined

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") || "").trim().toLowerCase()
  const password = String(formData.get("password") || "")
  const displayName = String(formData.get("displayName") || "").trim()
  const uid = String(formData.get("uid") || "").trim()

  if (email.length > 254 || !isValidEmail(email)) return { error: "Please enter a valid email address." }
  if (password.length < 8 || password.length > 128) return { error: "Password must be 8-128 characters." }
  if (displayName.length < 2 || displayName.length > 50) return { error: "Display name must be 2-50 characters." }
  if (uid && !/^\d{5,12}$/.test(uid)) return { error: "UID must be 5-12 digits, or left blank." }
  if (!(await withinIpRateLimit("signup-ip", 5, 60 * 60 * 1000)) ||
      !(await withinRateLimit("signup-email", email, 3, 60 * 60 * 1000))) {
    return { error: "Too many sign-up attempts. Please try again later." }
  }

  const existing = await getUserByEmail(email)
  if (existing) return { error: "An account with this email already exists." }

  const passwordHash = await hashPassword(password)
  const id = `USER#${email}`
  try {
    await createUser({
      id,
      email,
      passwordHash,
      displayName,
      uid,
      uids: uid ? { hsr: uid } : {},
      createdAt: Date.now(),
    })
    // seed an empty public stats row per game so the trailblazer shows up in every directory
    await Promise.all(GAME_IDS.map((g) => saveUserStats(buildUserStats(email, g, displayName, g === "hsr" ? uid : "", []))))
    // if a valid HSR UID was provided, auto-import their public profile (best-effort)
    if (validateUid("hsr", uid)) {
      try {
        const profile = await fetchProfile("hsr", uid)
        await saveGameProfile(email, profile)
      } catch {
        // non-fatal: the player can sync manually from the dashboard later
      }
    }
  } catch {
    return { error: "Could not create account. Please try again." }
  }

  await startSession(email)
  redirect("/dashboard")
}

export async function logIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") || "").trim().toLowerCase()
  const password = String(formData.get("password") || "")

  if (email.length > 254 || !isValidEmail(email) || !password || password.length > 128) {
    return { error: "Invalid email or password." }
  }
  if (!(await withinIpRateLimit("login-ip-email", 10, 15 * 60 * 1000, undefined, email)) ||
      !(await withinIpRateLimit("login-ip", 30, 15 * 60 * 1000))) {
    return { error: "Too many sign-in attempts. Please wait a few minutes and try again." }
  }

  const user = await getUserByEmail(email)
  if (!user) {
    // Spend the same bcrypt time as a real check so response timing does
    // not reveal whether the account exists.
    await hashPassword(password).catch(() => undefined)
    return { error: "Invalid email or password." }
  }

  const ok = await verifyPassword(password, user.passwordHash)
  if (!ok) return { error: "Invalid email or password." }

  await startSession(email)
  redirect("/dashboard")
}

export async function logOut(): Promise<void> {
  await endSession()
  redirect("/login")
}
