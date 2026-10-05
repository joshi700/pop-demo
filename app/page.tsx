"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import LikelihoodChart from "@/components/LikelihoodChart";
import Json from "@/components/Json";
import { Logo } from "@/components/Nav";
import {
  DEFAULT_THRESHOLD,
  HERO,
  MERCHANT,
  SUBSCRIBERS,
  TIMELINE,
  money,
  type PopWebhook,
  type RetryResult,
} from "@/lib/pop";
import { useLiveSettings, useMode } from "@/lib/store";

type Stage = "start" | "billing" | "declined" | "watching" | "window" | "retrying" | "recovered";
type RowStatus = "scheduled" | "processing" | "approved" | "declined" | "recovered";

const STEPS = [
  { title: "Recurring charge fails", body: "The monthly $100 MIT is declined: 51 Insufficient funds." },
  { title: "Add to POP watch list", body: "Merchant asks POP to watch this cardholder instead of retrying blind." },
  { title: "POP watches network signals", body: "Mastercard network data predicts when a retry is likely to approve." },
  { title: "Webhook notification", body: "POP calls the merchant's webhook: the retry window is open." },
  { title: "Try it now: MIT retry", body: "Merchant retries the stored-credential MIT through the Gateway." },
  { title: "Revenue recovered", body: "Approved on the first guided retry. Subscriber kept." },
];

const stepIndex: Record<Stage, number> = {
  start: 0,
  billing: 0,
  declined: 1,
  watching: 2,
  window: 3,
  retrying: 4,
  recovered: 5,
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function PopDemo() {
  const [mode] = useMode();
  const [live] = useLiveSettings();

  const [stage, setStage] = useState<Stage>("start");
  const [rows, setRows] = useState<Record<string, RowStatus>>(() => initialRows());
  const [day, setDay] = useState(0);
  const [threshold, setThreshold] = useState(DEFAULT_THRESHOLD);
  const [autoplay, setAutoplay] = useState(false);
  const [blind, setBlind] = useState<RetryResult[]>([]);
  const [webhook, setWebhook] = useState<{ event: PopWebhook; delivery: { status: number | null; via: string } } | null>(null);
  const [toast, setToast] = useState(false);
  const [retry, setRetry] = useState<RetryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPayload, setShowPayload] = useState(false);
  const [orderId, setOrderId] = useState("LF-SUB-000000");
  const [declinedAt, setDeclinedAt] = useState("");
  const txnCounter = useRef(1);
  const fired = useRef(false);

  useEffect(() => setOrderId(newOrderId()), []);

  function reset() {
    setStage("start");
    setRows(initialRows());
    setDay(0);
    setAutoplay(false);
    setBlind([]);
    setWebhook(null);
    setToast(false);
    setRetry(null);
    setError(null);
    setShowPayload(false);
    setOrderId(newOrderId());
    txnCounter.current = 1;
    fired.current = false;
  }

  async function runBilling() {
    setStage("billing");
    setRows(Object.fromEntries(SUBSCRIBERS.map((s) => [s.id, "processing"])));
    for (const s of SUBSCRIBERS) {
      await wait(450);
      setRows((r) => ({ ...r, [s.id]: s.firstAttempt === "APPROVED" ? "approved" : "declined" }));
    }
    setDeclinedAt(new Date().toISOString());
    setStage("declined");
  }

  const fireWebhook = useCallback(
    async (likelihood: number) => {
      setAutoplay(false);
      try {
        const res = await fetch("/api/pop/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            predictedApproval: likelihood / 100,
            orderId,
            transactionId: "1",
            agreementId: live.agreementId || undefined,
            declinedAt,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? `Webhook simulation failed (${res.status})`);
        setWebhook({ event: data.event, delivery: data.delivery });
        setStage("window");
        setToast(true);
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [orderId, live.agreementId, declinedAt],
  );

  // When the prediction crosses the merchant's threshold, POP sends the webhook.
  useEffect(() => {
    if (stage !== "watching" || fired.current) return;
    const p = TIMELINE[day];
    if (p.likelihood >= threshold) {
      fired.current = true;
      fireWebhook(p.likelihood);
    }
  }, [day, stage, threshold, fireWebhook]);

  useEffect(() => {
    if (!autoplay || stage !== "watching") return;
    if (day >= TIMELINE.length - 1) {
      setAutoplay(false);
      return;
    }
    const t = setTimeout(() => setDay((d) => d + 1), 1000);
    return () => clearTimeout(t);
  }, [autoplay, stage, day]);

  async function doRetry(guided: boolean) {
    setError(null);
    txnCounter.current += 1;
    const transactionId = String(txnCounter.current);
    if (guided) {
      setStage("retrying");
      setToast(false);
    }
    try {
      const res = await fetch("/api/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          guided,
          amount: HERO.amount,
          orderId,
          transactionId,
          token: live.token || undefined,
          agreementId: live.agreementId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Retry failed (${res.status})`);
      const r = data as RetryResult;
      if (guided) {
        setRetry(r);
        if (r.result === "SUCCESS") {
          setRows((rs) => ({ ...rs, [HERO.id]: "recovered" }));
          setStage("recovered");
        } else {
          setStage("window");
        }
      } else {
        setBlind((b) => [...b, r]);
      }
    } catch (e) {
      setError((e as Error).message);
      if (guided) setStage("window");
    }
  }

  const current = stepIndex[stage];
  const collected = SUBSCRIBERS.filter((s) => rows[s.id] === "approved" || rows[s.id] === "recovered").reduce(
    (n, s) => n + s.amount,
    0,
  );
  const atRisk = SUBSCRIBERS.filter((s) => rows[s.id] === "declined").reduce((n, s) => n + s.amount, 0);
  const scheduled = SUBSCRIBERS.reduce((n, s) => n + s.amount, 0);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Recover a failed recurring payment</h1>
          <p className="mt-1 text-sm text-stone-500">
            {MERCHANT.name} bills {money(HERO.amount)} a month by merchant-initiated transaction (MIT). One card
            declines. See how POP tells the merchant when to retry.
          </p>
        </div>
        <button onClick={reset} className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-50">
          Restart demo
        </button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Merchant console */}
        <div className="space-y-5 lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
            <div className="flex items-center justify-between bg-stone-900 px-4 py-3 text-white">
              <div>
                <div className="text-sm font-semibold">{MERCHANT.name} · Billing console</div>
                <div className="text-[11px] text-stone-400">
                  Merchant {MERCHANT.merchantId} · {MERCHANT.plan}
                </div>
              </div>
              <Bell count={stage === "window" ? 1 : 0} onClick={() => webhook && setToast(true)} />
            </div>

            <div className="grid grid-cols-3 divide-x divide-stone-100 border-b border-stone-100">
              <Kpi label="Scheduled today" value={money(scheduled)} />
              <Kpi label="Collected" value={money(collected)} tone={stage === "recovered" ? "good" : undefined} />
              <Kpi label="At risk" value={money(atRisk)} tone={atRisk ? "bad" : undefined} />
            </div>

            <div className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Recurring billing run · MIT</h2>
                {stage === "start" && (
                  <button
                    onClick={runBilling}
                    className="rounded-md bg-stone-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-black"
                  >
                    Run billing
                  </button>
                )}
              </div>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-stone-400">
                  <tr>
                    <th className="pb-2 font-medium">Subscriber</th>
                    <th className="hidden pb-2 font-medium sm:table-cell">Card</th>
                    <th className="pb-2 font-medium">Amount</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {SUBSCRIBERS.map((s) => (
                    <tr key={s.id} className={s.id === HERO.id && stage !== "start" ? "bg-stone-50/70" : ""}>
                      <td className="py-2.5">{s.name}</td>
                      <td className="hidden py-2.5 font-mono text-xs text-stone-500 sm:table-cell">MC •••• {s.last4}</td>
                      <td className="py-2.5 tabular-nums">{money(s.amount)}</td>
                      <td className="py-2.5">
                        <StatusChip status={rows[s.id]} />
                      </td>
                      <td className="py-2.5 text-right">
                        {s.id === HERO.id && stage === "declined" && (
                          <button
                            onClick={() => setStage("watching")}
                            className="animate-rise rounded-md bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800"
                          >
                            + Add to POP watch list
                          </button>
                        )}
                        {s.id === HERO.id && (stage === "watching" || stage === "window" || stage === "retrying") && (
                          <span className="text-xs font-medium text-teal-700">Watching</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows[HERO.id] === "declined" && stage === "declined" && (
                <p className="animate-rise mt-3 rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {HERO.name}: declined, response code 51 (insufficient funds). Retrying blind on a fixed schedule
                  usually fails again and counts toward card-scheme retry limits.
                </p>
              )}
            </div>
          </div>

          {/* Watch list */}
          {stepIndex[stage] >= 2 && (
            <section className="animate-rise overflow-hidden rounded-xl border border-teal-900/20 bg-white shadow-sm">
              <div className="flex items-center gap-2 bg-teal-950 px-4 py-3 text-white">
                <Logo />
                <div className="flex-1">
                  <div className="text-sm font-semibold">POP watch list</div>
                  <div className="text-[11px] text-teal-200">
                    wl_{HERO.id.slice(5)} · {HERO.name} · MC •••• {HERO.last4} · {money(HERO.amount)} · original order{" "}
                    {orderId}
                  </div>
                </div>
                <span className="rounded-full bg-teal-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                  {stage === "watching" ? "Monitoring" : stage === "recovered" ? "Resolved" : "Window open"}
                </span>
              </div>

              <div className="grid gap-5 p-4 md:grid-cols-5">
                <div className="md:col-span-3">
                  <LikelihoodChart day={day} threshold={threshold} />
                  <label className="mt-2 block">
                    <div className="flex justify-between text-xs text-stone-500">
                      <span>Notify me when predicted approval reaches</span>
                      <span className="font-mono font-semibold text-teal-800">{threshold}%</span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={90}
                      step={5}
                      value={threshold}
                      disabled={stage !== "watching"}
                      onChange={(e) => setThreshold(Number(e.target.value))}
                      className="mt-1 w-full accent-teal-700"
                    />
                  </label>
                </div>
                <div className="md:col-span-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400">Signals from the network</h3>
                  <ol className="mt-2 space-y-2">
                    {TIMELINE.slice(0, day + 1).map((p) => (
                      <li key={p.day} className="animate-rise flex gap-2 text-xs">
                        <span className="w-12 shrink-0 font-mono text-stone-400">{p.day === 0 ? "Day 0" : `Day ${p.day}`}</span>
                        <span className="text-stone-700">{p.signal}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              {stage === "watching" && (
                <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 bg-stone-50 px-4 py-3">
                  <button
                    onClick={() => setAutoplay(!autoplay)}
                    className="rounded-md bg-teal-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-teal-800"
                  >
                    {autoplay ? "Pause" : "▶ Fast-forward days"}
                  </button>
                  <button
                    onClick={() => setDay((d) => Math.min(TIMELINE.length - 1, d + 1))}
                    disabled={day >= TIMELINE.length - 1}
                    className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-100 disabled:opacity-50"
                  >
                    Next day
                  </button>
                  <span className="mx-1 hidden h-5 w-px bg-stone-300 sm:block" />
                  <button
                    onClick={() => doRetry(false)}
                    className="rounded-md border border-rose-200 bg-white px-3 py-1.5 text-sm text-rose-700 hover:bg-rose-50"
                  >
                    Retry now anyway (blind)
                  </button>
                  {blind.length > 0 && (
                    <span className="text-xs text-rose-700">
                      {blind.length} blind retr{blind.length === 1 ? "y" : "ies"} declined (51) and counted toward retry limits
                    </span>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Notification */}
          {webhook && (
            <section ref={scrollIn} className="animate-rise scroll-mt-24 rounded-xl border-2 border-teal-600 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 text-lg">🔔</div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
                    Webhook received · {webhook.event.type}
                  </div>
                  <h3 className="mt-0.5 font-semibold">
                    Retry window open for {HERO.name} (MC •••• {HERO.last4})
                  </h3>
                  <p className="mt-1 text-sm text-stone-600">
                    Predicted approval{" "}
                    <b className="text-teal-800">{Math.round(webhook.event.data.recommendation.predictedApproval * 100)}%</b>{" "}
                    · window closes in 48h · retry {money(webhook.event.data.original.amount)} on agreement{" "}
                    <span className="font-mono text-xs">{webhook.event.data.agreement.id}</span>
                  </p>
                  <p className="mt-1 text-xs text-stone-400">
                    Delivered to <span className="font-mono">POST /api/webhooks/pop</span>
                    {webhook.delivery.status ? ` · HTTP ${webhook.delivery.status}` : ""}
                    {webhook.delivery.via === "direct" ? " (recorded directly)" : ""}
                  </p>
                </div>
                {(stage === "window" || stage === "retrying") && (
                  <button
                    onClick={() => doRetry(true)}
                    disabled={stage === "retrying"}
                    className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-teal-800 disabled:opacity-60"
                  >
                    {stage === "retrying" ? "Retrying…" : "Try it now →"}
                  </button>
                )}
              </div>
              <button onClick={() => setShowPayload(!showPayload)} className="mt-3 text-xs font-medium text-teal-700 hover:underline">
                {showPayload ? "Hide" : "Show"} webhook payload
              </button>
              {showPayload && <Json value={webhook.event} className="mt-2 max-h-80" />}
            </section>
          )}

          {error && <div className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

          {/* Retry result */}
          {retry && (
            <section ref={scrollIn} className="animate-rise scroll-mt-24 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
              <div
                className={`flex items-center gap-3 px-4 py-3 ${
                  retry.result === "SUCCESS" ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900"
                }`}
              >
                <span className="text-xl">{retry.result === "SUCCESS" ? "✓" : "!"}</span>
                <div className="flex-1">
                  <div className="font-semibold">
                    {retry.result === "SUCCESS"
                      ? `MIT retry approved: ${money(HERO.amount)} recovered`
                      : `MIT retry ${retry.gatewayCode}`}
                  </div>
                  <div className="text-xs opacity-80">
                    Gateway code {retry.gatewayCode}
                    {retry.authorizationCode ? ` · auth code ${retry.authorizationCode}` : ""} · order {retry.orderId} ·
                    transaction {retry.transactionId} · {retry.source}
                    {retry.error ? ` · ${retry.error}` : ""}
                  </div>
                </div>
              </div>
              <div className="grid gap-4 p-4 md:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400">Gateway request</h3>
                  <p className="mt-1 break-all font-mono text-[11px] text-stone-500">
                    {retry.request.method} {retry.request.url}
                  </p>
                  <Json value={retry.request.body} className="mt-2" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400">Response</h3>
                  <Json
                    value={
                      retry.raw ?? {
                        result: retry.result,
                        response: { gatewayCode: retry.gatewayCode, acquirerCode: retry.responseCode },
                        transaction: { id: retry.transactionId, authorizationCode: retry.authorizationCode, source: "MERCHANT" },
                      }
                    }
                    className="mt-2 max-h-72"
                  />
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Story rail */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-4 lg:self-start">
          <section className="rounded-xl border border-stone-200 bg-white p-4">
            <h2 className="text-sm font-semibold">The flow</h2>
            <ol className="mt-3 space-y-3">
              {STEPS.map((s, i) => {
                const state = stage === "recovered" || i < current ? "done" : i === current ? "now" : "todo";
                return (
                  <li key={s.title} className="flex gap-3">
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        state === "done"
                          ? "bg-teal-700 text-white"
                          : state === "now"
                            ? "bg-white text-teal-800 ring-2 ring-teal-700"
                            : "bg-stone-100 text-stone-400"
                      }`}
                    >
                      {state === "done" ? "✓" : i + 1}
                    </span>
                    <div>
                      <div className={`text-sm font-medium ${state === "todo" ? "text-stone-400" : "text-stone-900"}`}>{s.title}</div>
                      {state !== "todo" && <div className="text-xs text-stone-500">{s.body}</div>}
                    </div>
                  </li>
                );
              })}
            </ol>
            <NextHint stage={stage} />
          </section>

          <section className="rounded-xl border border-stone-200 bg-white p-4">
            <h2 className="text-sm font-semibold">Blind retries vs POP</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-lg bg-rose-50 p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">Blind schedule</div>
                <div className="mt-1 text-2xl font-semibold text-rose-800">{Math.max(3, blind.length)}×</div>
                <div className="text-xs text-rose-700">retries, likely declined</div>
              </div>
              <div className="rounded-lg bg-teal-50 p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">POP-guided</div>
                <div className="mt-1 text-2xl font-semibold text-teal-800">1×</div>
                <div className="text-xs text-teal-700">retry, at the right time</div>
              </div>
            </div>
            <ul className="mt-3 space-y-1 text-xs text-stone-600">
              <li>• Fewer declines and retry fees from the card schemes</li>
              <li>• Higher approval rate and recovered revenue</li>
              <li>• Less involuntary churn: the subscriber never notices</li>
            </ul>
          </section>

          <p className="px-1 text-[11px] leading-relaxed text-stone-400">
            Illustrative demo with mock data. Signals, predictions and webhook format are simplified for
            demonstration and do not describe the production POP service.
          </p>
        </aside>
      </div>

      {/* Toast */}
      {toast && webhook && (
        <div className="animate-rise fixed right-4 top-20 z-40 w-80 rounded-xl border border-teal-200 bg-white p-4 shadow-xl">
          <div className="flex items-start gap-3">
            <Logo className="h-8 w-8 shrink-0" />
            <div className="flex-1">
              <div className="text-xs font-semibold text-teal-700">POP · now</div>
              <div className="text-sm font-semibold">Good time to retry {HERO.name}</div>
              <div className="text-xs text-stone-500">
                MC •••• {HERO.last4} · {money(HERO.amount)} ·{" "}
                {Math.round(webhook.event.data.recommendation.predictedApproval * 100)}% predicted approval
              </div>
            </div>
            <button onClick={() => setToast(false)} className="text-stone-400 hover:text-stone-700" aria-label="Dismiss">
              ×
            </button>
          </div>
          {stage === "window" && (
            <button
              onClick={() => doRetry(true)}
              className="mt-3 w-full rounded-md bg-teal-700 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Try it now
            </button>
          )}
        </div>
      )}
    </main>
  );
}

/** Bring newly revealed cards into view so the presenter doesn't have to scroll. */
function scrollIn(el: HTMLElement | null) {
  if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
}

function NextHint({ stage }: { stage: Stage }) {
  const hint: Partial<Record<Stage, string>> = {
    start: "Press Run billing to start this month's recurring charges.",
    declined: "Add Alex to the POP watch list.",
    watching: "Fast-forward the days and watch the prediction rise. Try a blind retry to compare.",
    window: "POP sent a webhook. Press Try it now.",
    recovered: "Done. Restart the demo to run it again.",
  };
  if (!hint[stage]) return null;
  return <div className="mt-4 rounded-md bg-teal-50 px-3 py-2 text-xs text-teal-900">{hint[stage]}</div>;
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  return (
    <div className="px-4 py-3">
      <div className="text-[11px] font-medium text-stone-400">{label}</div>
      <div
        className={`mt-0.5 text-lg font-semibold tabular-nums ${
          tone === "good" ? "text-emerald-700" : tone === "bad" ? "text-rose-700" : "text-stone-900"
        }`}
      >
        {value}
      </div>
    </div>
  );
}

function StatusChip({ status }: { status: RowStatus }) {
  const map: Record<RowStatus, [string, string]> = {
    scheduled: ["Scheduled", "bg-stone-100 text-stone-500"],
    processing: ["Processing…", "bg-sky-100 text-sky-700"],
    approved: ["Approved", "bg-emerald-100 text-emerald-800"],
    declined: ["Declined · 51", "bg-rose-100 text-rose-800"],
    recovered: ["Recovered by POP", "bg-teal-100 text-teal-800"],
  };
  const [label, cls] = map[status];
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{label}</span>;
}

function Bell({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="relative rounded-full p-1.5 hover:bg-white/10" aria-label="Notifications">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.7 21a2 2 0 0 1-3.4 0" />
      </svg>
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 animate-pulse items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold">
          {count}
        </span>
      )}
    </button>
  );
}

function initialRows(): Record<string, RowStatus> {
  return Object.fromEntries(SUBSCRIBERS.map((s) => [s.id, "scheduled" as RowStatus]));
}

function newOrderId() {
  return "LF-SUB-" + Math.floor(100000 + Math.random() * 900000);
}
