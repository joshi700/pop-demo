import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { addEvent, clearEvents, listEvents } from "@/lib/events";
import type { PopWebhook } from "@/lib/pop";

// Real webhook receiver. Point POP (or Postman) at:  POST <app-url>/api/webhooks/pop
// If POP_WEBHOOK_SECRET is set, the X-POP-Signature header must be
// hex(HMAC-SHA256(secret, rawBody)).

const SECRET = process.env.POP_WEBHOOK_SECRET;

export async function POST(req: Request) {
  const raw = await req.text();

  if (SECRET) {
    const sig = req.headers.get("x-pop-signature") ?? "";
    const expected = createHmac("sha256", SECRET).update(raw).digest("hex");
    const ok = sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    if (!ok) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: PopWebhook;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  if (!event?.type || !event?.data) {
    return NextResponse.json({ error: "Expected { id, type, created, data }" }, { status: 400 });
  }

  addEvent({ ...event, id: event.id ?? `evt_${Date.now().toString(36)}`, created: event.created ?? new Date().toISOString() });
  return NextResponse.json({ received: true, id: event.id });
}

export async function GET() {
  return NextResponse.json({ signed: Boolean(SECRET), events: listEvents() });
}

export async function DELETE() {
  clearEvents();
  return NextResponse.json({ cleared: true });
}
