import type { Metadata } from "next";
import "./globals.css";
import Nav from "@/components/Nav";

export const metadata: Metadata = {
  title: "POP Demo",
  description: "Payment Optimisation Platform demo: watch list, retry-window webhook and MIT retry.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans min-h-screen">
        <Nav />
        {children}
        <footer className="border-t border-stone-200">
          <div className="mx-auto max-w-7xl px-4 py-4 text-sm sm:px-6">
            <a href="https://mastercard-gateway-demo-hub.vercel.app" className="text-teal-700 hover:text-teal-900 hover:underline">
              ← Back to Demo Hub
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}
