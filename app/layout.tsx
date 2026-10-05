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
      </body>
    </html>
  );
}
