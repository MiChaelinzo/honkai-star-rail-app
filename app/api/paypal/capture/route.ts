import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { recordSupporterEvent, setSupporter } from "@/lib/db"
import { PAYPAL_API, PAYPAL_LIVE, paypalToken } from "@/lib/paypal"

export async function GET(request: Request) {
  const user = await getCurrentUser()
  const { searchParams, origin } = new URL(request.url)
  const orderId = searchParams.get("token")
  if (!user || !orderId) return NextResponse.redirect(new URL("/settings?paypal=failed", origin))
  try {
    const token = await paypalToken()
    const capture = await fetch(`${PAYPAL_API}/v2/checkout/orders/${orderId}/capture`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      cache: "no-store",
    })
    const data = await capture.json()
    const unit = data.purchase_units?.[0]
    const cap = unit?.payments?.captures?.[0]
    const valid = data.status === "COMPLETED" && unit?.custom_id?.toLowerCase() === user.email.toLowerCase()
      && cap?.amount?.currency_code === "USD" && cap?.amount?.value === "5.00"
    if (valid) {
      await recordSupporterEvent({
        id: cap.id || orderId, kind: "capture_completed", email: user.email.toLowerCase(),
        orderId, captureId: cap.id, amount: cap.amount.value, currency: cap.amount.currency_code,
        live: PAYPAL_LIVE, createdAt: Date.now(),
      })
      await setSupporter(user.email, true, "approved")
      return NextResponse.redirect(new URL("/settings?paypal=success", origin))
    }
  } catch { /* safe redirect below */ }
  return NextResponse.redirect(new URL("/settings?paypal=failed", origin))
}
