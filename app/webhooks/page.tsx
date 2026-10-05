"use client";

import { useCallback, useEffect, useState } from "react";
import Json from "@/components/Json";
import type { PopWebhook } from "@/lib/pop";

export default function WebhooksPage() {
  const [events, setEvents] = useState<PopWebhook[]>([]);
  const [signed, setSigned] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/webhooks/pop", { cache: "no-store" });
      const d = await r.json();
      setEvents(d.events);
      setSigned(d.signed);
    } catch {}
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [load]);

  const sample = {
    type: "pop.retry_window.opened",
    data: {
      watchId: "wl_8812",
      merchantId: "LUMENFIT01",
      customerRef: "cust_8812",
      card: { brand: "MASTERCARD", last4: "0008" },
      original: { orderId: "LF-SUB-123456", transactionId: "1", amount: 100, currency: "USD", responseCode: "51" },
      agreement: { id: "AGR-LF-2291", type: "RECURRING" },
      recommendation: { action: "RETRY_NOW", predictedApproval: 0.91 },
    },
  };
  const curl = `curl -X POST ${origin || "https://<your-app>"}/api/webhooks/pop \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(sample)}'`;

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Webhook endpoint</h1>
          <p className="mt-1 text-sm text-stone-500">
            A real endpoint that receives POP notifications. Events from the demo and from your own calls show up here,
            refreshed every 3 seconds.
          </p>
        </div>
        <button
          onClick={async () => {
            await fetch("/api/webhooks/pop", { method: "DELETE" });
            load();
          }}
          className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-50"
        >
          Clear log
        </button>
      </div>

      <section className="mt-6 rounded-xl border border-stone-200 bg-white p-5">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded bg-teal-100 px-2 py-0.5 font-mono text-xs font-semibold text-teal-800">POST</span>
          <code className="font-mono text-sm">{origin}/api/webhooks/pop</code>
          <span
            className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              signed ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-500"
            }`}
          >
            {signed ? "Signature required" : "Unsigned (set POP_WEBHOOK_SECRET to require)"}
          </span>
        </div>
        <h3 className="mt-4 text-xs font-semibold uppercase tracking-wider text-stone-400">Send a test event</h3>
        <pre className="mt-1 overflow-auto rounded-md bg-stone-950 p-3 font-mono text-[11px] text-stone-100">{curl}</pre>
        {signed && (
          <p className="mt-2 text-xs text-stone-500">
            Add header <code className="font-mono">X-POP-Signature: hex(HMAC-SHA256(secret, rawBody))</code>.
          </p>
        )}
      </section>

      <section className="mt-6 overflow-hidden rounded-xl border border-stone-200 bg-white">
        <div className="border-b border-stone-100 px-5 py-3 text-sm font-semibold">Received events ({events.length})</div>
        {events.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-stone-500">
            No events yet. Run the demo or send the curl above.
          </p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {events.map((e) => (
              <li key={e.id + e.created}>
                <button
                  onClick={() => setOpen(open === e.id ? null : e.id)}
                  className="flex w-full items-center gap-3 px-5 py-3 text-left text-sm hover:bg-stone-50"
                >
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">200</span>
                  <span className="font-mono text-xs">{e.type}</span>
                  <span className="hidden text-xs text-stone-500 sm:inline">
                    {e.data?.customerRef} · •••• {e.data?.card?.last4} ·{" "}
                    {e.data?.recommendation ? Math.round(e.data.recommendation.predictedApproval * 100) + "%" : ""}
                  </span>
                  <span className="ml-auto font-mono text-[11px] text-stone-400">
                    {new Date(e.created).toLocaleTimeString()}
                  </span>
                </button>
                {open === e.id && <Json value={e} className="mx-5 mb-4 max-h-96" />}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
