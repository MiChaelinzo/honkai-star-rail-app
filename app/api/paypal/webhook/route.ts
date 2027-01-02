import { NextResponse } from "next/server"
import { recordSupporterEvent, setSupporter } from "@/lib/db"
import { PAYPAL_LIVE, verifyPayPalWebhook } from "@/lib/paypal"

// PayPal webhook: PAYMENT.CAPTURE.COMPLETED (and subscription events if a
// plan is added later). Signature-verified; idempotent by capture/event id.
export async function POST(request: Request) {
  let event: any
  try { event = await request.json() } catch { return NextResponse.json({ ok: false }, { status: 400 }) }
  if (!(await verifyPayPalWebhook(request.headers, event).catch(() => false))) {
    return NextResponse.json({ ok: false, error: "unverified" }, { status: 401 })
  }
  const resource = event.resource || {}
  if (event.event_type === "PAYMENT.CAPTURE.COMPLETED") {
    const email = typeof resource.custom_id === "string" && resource.custom_id.includes("@")
      ? resource.custom_id.toLowerCase() : undefined
    await recordSupporterEvent({
      id: resource.id || event.id, kind: "webhook_capture_completed", email,
      captureId: resource.id, amount: resource.amount?.value, currency: resource.amount?.currency_code,
      live: PAYPAL_LIVE, createdAt: Date.now(),
    })
    if (email && resource.amount?.currency_code === "USD" && resource.amount?.value === "5.00") {
      await setSupporter(email, true, "approved")
    }
  } else {
    await recordSupporterEvent({
      id: event.id, kind: String(event.event_type || "unknown").toLowerCase(),
      live: PAYPAL_LIVE, createdAt: Date.now(),
    })
  }
  return NextResponse.json({ ok: true })
}
