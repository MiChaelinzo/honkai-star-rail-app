"use server"

import { revalidatePath } from "next/cache"
import { nanoid } from "nanoid"
import { getCurrentUser } from "@/lib/auth"
import { getTodos, saveTodos } from "@/lib/db"
import type { TodoItem } from "@/lib/types"

const CATEGORIES = ["daily", "weekly", "goal"] as const
async function requireSupporter() {
  const user = await getCurrentUser()
  if (!user) throw new Error("Not signed in")
  // Todo is a Supporter perk; enforce server-side, not just in the page UI.
  if (!user.isSupporter && !user.isAdmin) throw new Error("Supporter feature")
  return user
}

export async function addTodo(text: string, category: TodoItem["category"]): Promise<TodoItem[]> {
  const user = await requireSupporter()
  if (!CATEGORIES.includes(category)) throw new Error("Invalid category")
  const clean = text.trim().slice(0, 200)
  if (!clean) return getTodos(user.email)
  const items = await getTodos(user.email)
  if (items.length >= 500) return items
  items.push({ id: nanoid(8), text: clean, done: false, category, createdAt: Date.now() })
  await saveTodos(user.email, items)
  revalidatePath("/todo")
  return items
}

export async function toggleTodo(id: string): Promise<TodoItem[]> {
  const user = await requireSupporter()
  const items = await getTodos(user.email)
  const next = items.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
  await saveTodos(user.email, next)
  revalidatePath("/todo")
  return next
}

export async function deleteTodo(id: string): Promise<TodoItem[]> {
  const user = await requireSupporter()
  const items = (await getTodos(user.email)).filter((t) => t.id !== id)
  await saveTodos(user.email, items)
  revalidatePath("/todo")
  return items
}

// Clears completed items, or all items in a category reset (for dailies/weeklies).
export async function resetCategory(category: TodoItem["category"]): Promise<TodoItem[]> {
  const user = await requireSupporter()
  if (!CATEGORIES.includes(category)) throw new Error("Invalid category")
  const items = (await getTodos(user.email)).map((t) =>
    t.category === category ? { ...t, done: false } : t,
  )
  await saveTodos(user.email, items)
  revalidatePath("/todo")
  return items
}
