import { NextResponse } from "next/server"
import { recordSupporterEvent, setSupporter } from "@/lib/db"
import { PAYPAL_LIVE, verifyPayPalWebhook } from "@/lib/paypal"

// PayPal webhook: PAYMENT.CAPTURE.COMPLETED (and subscription events if a
// plan is added later). Signature-verified; idempotent by capture/event id.
export async function POST(request: Request) {
  // Reject oversized / unsigned-looking payloads before spending a
  // PayPal verification call on them.
  const declared = Number(request.headers.get("content-length") || 0)
  if (declared > 256 * 1024) return NextResponse.json({ ok: false }, { status: 413 })
  if (!request.headers.get("paypal-transmission-id") || !request.headers.get("paypal-transmission-sig")) {
    return NextResponse.json({ ok: false, error: "unverified" }, { status: 401 })
  }
  let event: any
  try {
    const text = await request.text()
    if (text.length > 256 * 1024) return NextResponse.json({ ok: false }, { status: 413 })
    event = JSON.parse(text)
  } catch { return NextResponse.json({ ok: false }, { status: 400 }) }
  if (!event || typeof event !== "object" || typeof event.event_type !== "string" ||
      event.event_type.length > 100 || typeof event.id !== "string" || event.id.length > 128) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  if (!(await verifyPayPalWebhook(request.headers, event).catch(() => false))) {
    return NextResponse.json({ ok: false, error: "unverified" }, { status: 401 })
  }
  const resource = event.resource || {}
  if (event.event_type === "PAYMENT.CAPTURE.COMPLETED") {
    const email = typeof resource.custom_id === "string" && resource.custom_id.length <= 254 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resource.custom_id)
      ? resource.custom_id.toLowerCase() : undefined
    await recordSupporterEvent({
      id: String(resource.id || event.id).slice(0, 128), kind: "webhook_capture_completed", email,
      captureId: resource.id, amount: resource.amount?.value, currency: resource.amount?.currency_code,
      live: PAYPAL_LIVE, createdAt: Date.now(),
    })
    if (email && resource.amount?.currency_code === "USD" && resource.amount?.value === "5.00") {
      await setSupporter(email, true, "approved")
    }
  } else {
    await recordSupporterEvent({
      id: event.id, kind: String(event.event_type || "unknown").toLowerCase().slice(0, 100),
      live: PAYPAL_LIVE, createdAt: Date.now(),
    })
  }
  return NextResponse.json({ ok: true })
}
