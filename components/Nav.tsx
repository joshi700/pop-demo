"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMode } from "@/lib/store";

const TABS = [
  { href: "/", label: "Demo" },
  { href: "/webhooks", label: "Webhooks" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/settings", label: "Settings" },
];

export function Logo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="10" fill="#134e4a" />
      <path d="M6.5 15.5 10 12l2.5 2.5L17.5 9" stroke="#5eead4" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 9h3.5v3.5" stroke="#5eead4" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Nav() {
  const path = usePathname();
  const [mode] = useMode();
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <Logo />
          <span className="text-lg font-semibold tracking-tight">POP</span>
          <span className="hidden text-sm text-stone-400 md:inline">Payment Optimisation</span>
        </Link>
        <nav className="flex gap-1 overflow-x-auto text-sm">
          {TABS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 ${
                path === t.href ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-100"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <Link
          href="/settings"
          className={`ml-auto whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ${
            mode === "live" ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-600"
          }`}
        >
          {mode === "live" ? "Live Gateway" : "Mock mode"}
        </Link>
      </div>
    </header>
  );
}
