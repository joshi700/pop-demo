import Link from "next/link";

const BLOCKS = [
  {
    title: "The problem",
    body: "Approval rates are hard to optimise. Acquirers and merchants only see the data in their own systems. A recurring charge that fails for insufficient funds is usually retried on a fixed schedule, so it fails again, collects retry fees and loses the subscriber.",
  },
  {
    title: "What POP is",
    body: "Mastercard's Payment Optimisation Platform is a network-based service. It uses Mastercard data from billions of transactions to improve authorisations and to give insights that raise approval rates. Mastercard reported a 9–15% conversion uplift in early pilots, with Adyen, NEOPAY, Tap Payments and Worldpay as launch partners.",
  },
  {
    title: "The scenario in this demo",
    body: "The merchant adds a cardholder with a failed recurring payment to a POP watch list. POP watches network signals and predicts when a retry is likely to be approved. When the prediction passes the merchant's threshold, POP calls the merchant's webhook. The merchant then retries the payment as an MIT on the stored credential and recurring agreement, through the Mastercard Gateway.",
  },
];

export default function HowItWorks() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <h1 className="text-xl font-semibold tracking-tight">How it works</h1>

      <div className="mt-6 grid gap-4">
        {BLOCKS.map((b) => (
          <section key={b.title} className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="text-sm font-semibold">{b.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">{b.body}</p>
          </section>
        ))}
      </div>

      <section className="mt-6 rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="text-sm font-semibold">Sequence</h2>
        <ol className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          {[
            ["Merchant → Gateway", "Scheduled MIT PAY (recurring agreement)"],
            ["Issuer → Merchant", "Declined: 51 Insufficient funds"],
            ["Merchant → POP", "Add cardholder to the watch list"],
            ["POP", "Watches network signals, predicts approval"],
            ["POP → Merchant", "Webhook: pop.retry_window.opened"],
            ["Merchant → Gateway", "MIT PAY retry with token and agreement. Approved"],
          ].map(([who, what], i) => (
            <li key={i} className="flex gap-3 rounded-lg bg-stone-50 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-semibold text-white">
                {i + 1}
              </span>
              <div>
                <div className="text-xs font-semibold text-teal-800">{who}</div>
                <div className="text-stone-700">{what}</div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <p className="mt-6 text-xs text-stone-400">
        Source:{" "}
        <a
          className="underline"
          href="https://www.mastercard.com/in/en/news-and-trends/press/2025/october/Mastercard-Payment-Optimization-Platform-uses-the-power-of-data-to-drive-more-approvals.html"
          target="_blank"
          rel="noopener noreferrer"
        >
          Mastercard press release, 13 October 2025
        </a>
        . The watch list, signals and webhook format in this demo are illustrative.
      </p>

      <Link href="/" className="mt-6 inline-block rounded-md bg-stone-900 px-4 py-2 text-sm font-semibold text-white">
        Run the demo →
      </Link>
    </main>
  );
}
