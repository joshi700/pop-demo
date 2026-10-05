import { NextResponse } from "next/server";
import { createHmac } from "crypto";
import { addEvent } from "@/lib/events";
import { HERO, MERCHANT, type PopWebhook } from "@/lib/pop";

// Plays the part of POP: builds a "retry window opened" event and delivers it
// to this app's own webhook endpoint over HTTP, signed the same way POP would.

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    predictedApproval?: number;
    orderId?: string;
    transactionId?: string;
    agreementId?: string;
    declinedAt?: string;
  };

  const now = new Date();
  const event: PopWebhook = {
    id: `evt_${now.getTime().toString(36)}`,
    type: "pop.retry_window.opened",
    created: now.toISOString(),
    data: {
      watchId: `wl_${HERO.id.slice(5)}`,
      merchantId: MERCHANT.merchantId,
      customerRef: HERO.id,
      card: { brand: "MASTERCARD", last4: HERO.last4 },
      original: {
        orderId: body.orderId ?? "LF-SUB-000000",
        transactionId: body.transactionId ?? "1",
        amount: HERO.amount,
        currency: "USD",
        responseCode: "51",
        declinedAt: body.declinedAt ?? now.toISOString(),
      },
      agreement: { id: body.agreementId ?? "AGR-LF-2291", type: "RECURRING" },
      recommendation: {
        action: "RETRY_NOW",
        predictedApproval: body.predictedApproval ?? 0.91,
        windowExpiresAt: new Date(now.getTime() + 48 * 3600 * 1000).toISOString(),
      },
    },
  };

  const raw = JSON.stringify(event);
  const secret = process.env.POP_WEBHOOK_SECRET;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (secret) headers["X-POP-Signature"] = createHmac("sha256", secret).update(raw).digest("hex");

  let delivery: { status: number | null; via: "http" | "direct" } = { status: null, via: "http" };
  try {
    const res = await fetch(new URL("/api/webhooks/pop", req.url), { method: "POST", headers, body: raw, cache: "no-store" });
    delivery.status = res.status;
    if (!res.ok) throw new Error(String(res.status));
  } catch {
    // e.g. deployment protection blocking the self-call: record it directly instead.
    addEvent(event);
    delivery = { status: delivery.status, via: "direct" };
  }

  return NextResponse.json({ event, delivery, signed: Boolean(secret) });
}
