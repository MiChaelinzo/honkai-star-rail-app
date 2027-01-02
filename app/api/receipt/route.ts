import { type NextRequest, NextResponse } from "next/server"
import { get, put } from "@vercel/blob"
import { nanoid } from "nanoid"
import { getCurrentUser, getCurrentAdmin } from "@/lib/auth"
import { createReceipt, setSupporter } from "@/lib/db"
import type { ReceiptSubmission } from "@/lib/types"
import { withinRateLimit } from "@/lib/rate-limit"

const MAX_BYTES = 8 * 1024 * 1024 // 8 MB
const ALLOWED: Record<string, string> = {
  "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp",
  "image/gif": ".gif", "application/pdf": ".pdf",
}
// Magic-byte check so a renamed HTML/script file cannot pose as an image.
async function hasValidMagic(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  const starts = (...bytes: number[]) => bytes.every((b, i) => head[i] === b)
  switch (file.type) {
    case "image/png": return starts(0x89, 0x50, 0x4e, 0x47)
    case "image/jpeg": return starts(0xff, 0xd8, 0xff)
    case "image/gif": return starts(0x47, 0x49, 0x46, 0x38)
    case "image/webp": return starts(0x52, 0x49, 0x46, 0x46) && head[8] === 0x57 && head[9] === 0x45
    case "application/pdf": return starts(0x25, 0x50, 0x44, 0x46)
    default: return false
  }
}

// A user submits a payment receipt to claim Supporter. Uploading is done via a
// route handler (not a Server Action) so large files aren't capped at 1 MB.
// This does NOT grant access — it creates a pending submission for admin review.
export async function POST(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "You must be signed in." }, { status: 401 })
  if (user.supporterStatus === "approved") return NextResponse.json({ error: "You're already a Supporter." }, { status: 400 })
  if (user.supporterStatus === "pending")
    return NextResponse.json({ error: "You already have a receipt awaiting review." }, { status: 400 })

  const formData = await request.formData()
  const file = formData.get("receipt")
  if (!(await withinRateLimit("receipt-upload", user.email.toLowerCase(), 5, 24 * 60 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many receipt uploads. Please try again later." }, { status: 429 })
  }
  const provider = String(formData.get("provider") ?? "").trim().slice(0, 50) || "Other"
  const amount = String(formData.get("amount") ?? "").trim().slice(0, 32)
  const note = String(formData.get("note") ?? "").trim().slice(0, 500)

  if (!(file instanceof File) || file.size === 0)
    return NextResponse.json({ error: "Please attach your receipt file." }, { status: 400 })
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "File is too large (max 8 MB)." }, { status: 400 })
  if (!ALLOWED[file.type] || !(await hasValidMagic(file)))
    return NextResponse.json({ error: "Use a PNG, JPG, WebP, GIF, or PDF file." }, { status: 400 })

  const id = nanoid(12)
  const submittedAt = Date.now()
  const ext = ALLOWED[file.type] // extension from validated type, never the filename

  let pathname: string
  try {
    const blob = await put(`receipts/${user.email}/${id}${ext}`, file, {
      access: "private",
      addRandomSuffix: true,
    })
    pathname = blob.pathname
  } catch (err) {
    console.log("[v0] receipt upload failed:", err)
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 500 })
  }

  const receipt: ReceiptSubmission = {
    id,
    email: user.email,
    displayName: user.displayName,
    pathname,
    filename: file.name.slice(0, 200),
    contentType: file.type,
    provider,
    amount: amount || undefined,
    note: note || undefined,
    status: "pending",
    submittedAt,
  }

  await createReceipt(receipt)
  await setSupporter(user.email, false, "pending")

  return NextResponse.json({ success: "Receipt submitted! We'll review it and unlock Supporter once verified." })
}

// Serves a private receipt blob, but only to authenticated admins.
export async function GET(request: NextRequest) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const pathname = request.nextUrl.searchParams.get("pathname")
  if (!pathname || !pathname.startsWith("receipts/") || pathname.includes("..") || pathname.length > 512) {
    return NextResponse.json({ error: "Missing pathname" }, { status: 400 })
  }

  try {
    const result = await get(pathname, {
      access: "private",
      ifNoneMatch: request.headers.get("if-none-match") ?? undefined,
    })
    if (!result) return new NextResponse("Not found", { status: 404 })

    if (result.statusCode === 304) {
      return new NextResponse(null, {
        status: 304,
        headers: { ETag: result.blob.etag, "Cache-Control": "private, no-cache" },
      })
    }

    return new NextResponse(result.stream, {
      headers: {
        "Content-Type": result.blob.contentType,
        ETag: result.blob.etag,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
      },
    })
  } catch (err) {
    console.log("[v0] receipt serve failed:", err)
    return NextResponse.json({ error: "Failed to serve file" }, { status: 500 })
  }
}
