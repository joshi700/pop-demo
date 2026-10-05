"use client";

import { useEffect, useState } from "react";
import { useLiveSettings, useMode, type Mode } from "@/lib/store";

type Info = { liveConfigured: boolean; host: string; version: string; merchantId: string | null };

const inputCls =
  "w-full rounded-md border border-stone-300 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-stone-900 focus:ring-1 focus:ring-stone-900";

export default function SettingsPage() {
  const [mode, setMode] = useMode();
  const [live, setLive] = useLiveSettings();
  const [info, setInfo] = useState<Info | null>(null);

  useEffect(() => {
    fetch("/api/retry")
      .then((r) => r.json())
      .then(setInfo)
      .catch(() => null);
  }, []);

  const options: { id: Mode; title: string; body: string; disabled?: boolean }[] = [
    {
      id: "mock",
      title: "Mock",
      body: "The guided retry approves and blind retries decline. No external calls.",
    },
    {
      id: "live",
      title: "Live Gateway",
      body: info?.liveConfigured
        ? `"Try it now" sends a real MIT PAY to ${info.host} as merchant ${info.merchantId}.`
        : "Not configured. Set GATEWAY_MERCHANT_ID and GATEWAY_API_PASSWORD in the deployment environment.",
      disabled: !info?.liveConfigured,
    },
  ];

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <h1 className="text-xl font-semibold tracking-tight">Settings</h1>

      <section className="mt-6 rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="text-sm font-semibold">Retry mode</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {options.map((o) => (
            <button
              key={o.id}
              disabled={o.disabled}
              onClick={() => setMode(o.id)}
              className={`rounded-lg border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                mode === o.id ? "border-stone-900 ring-1 ring-stone-900" : "border-stone-200 hover:border-stone-400"
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span className={`h-3 w-3 rounded-full border ${mode === o.id ? "border-stone-900 bg-stone-900" : "border-stone-300"}`} />
                {o.title}
              </div>
              <p className="mt-1 text-xs text-stone-500">{o.body}</p>
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-stone-500">
          The first billing decline and the POP signals are always simulated. Live mode only affects the MIT retry.
        </p>
      </section>

      <section className="mt-6 rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="text-sm font-semibold">Stored credential for the live MIT</h2>
        <p className="mt-1 text-sm text-stone-500">
          Use the card token and recurring agreement ID from a CIT you have already made, for example in flow 3 of the
          CIT / MIT demo. Kept in this browser only.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-500">Card token (sourceOfFunds.token)</span>
            <input className={inputCls} value={live.token} onChange={(e) => setLive({ ...live, token: e.target.value })} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-500">Agreement ID (agreement.id)</span>
            <input
              className={inputCls}
              value={live.agreementId}
              onChange={(e) => setLive({ ...live, agreementId: e.target.value })}
            />
          </label>
        </div>
      </section>

      <section className="mt-6 rounded-xl border border-stone-200 bg-white p-5 text-sm text-stone-600">
        <h2 className="text-sm font-semibold text-stone-900">Server environment variables</h2>
        <ul className="mt-2 space-y-1 font-mono text-xs">
          <li>GATEWAY_MERCHANT_ID / GATEWAY_API_PASSWORD: Gateway credentials for the live MIT retry</li>
          <li>GATEWAY_HOST (default mtf.gateway.mastercard.com) · GATEWAY_API_VERSION (default 100) · GATEWAY_CURRENCY</li>
          <li>POP_WEBHOOK_SECRET: require a signed X-POP-Signature on incoming webhooks</li>
        </ul>
      </section>
    </main>
  );
}
