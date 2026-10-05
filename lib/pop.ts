// Shared demo data for the POP (Payment Optimisation Platform) story.
// The watch-list → webhook → MIT retry flow is illustrative, built for demos.

export const MERCHANT = {
  name: "Lumen Fitness",
  merchantId: "LUMENFIT01",
  plan: "Monthly membership",
};

export type Subscriber = {
  id: string;
  name: string;
  last4: string;
  amount: number;
  /** Outcome of the scheduled MIT in the billing run. */
  firstAttempt: "APPROVED" | "DECLINED";
};

export const SUBSCRIBERS: Subscriber[] = [
  { id: "cust_8812", name: "Alex Morgan", last4: "0008", amount: 100, firstAttempt: "DECLINED" },
  { id: "cust_8813", name: "Priya Nair", last4: "4421", amount: 100, firstAttempt: "APPROVED" },
  { id: "cust_8814", name: "Diego Alvarez", last4: "7310", amount: 100, firstAttempt: "APPROVED" },
  { id: "cust_8815", name: "Mei Tanaka", last4: "2290", amount: 100, firstAttempt: "APPROVED" },
];

export const HERO = SUBSCRIBERS[0];

/** Predicted approval (%) for a retry on each day after the decline, with the signal POP saw. */
export const TIMELINE: { day: number; likelihood: number; signal: string }[] = [
  { day: 0, likelihood: 9, signal: "Recurring MIT declined: 51 Insufficient funds." },
  { day: 1, likelihood: 12, signal: "No approved activity on the card across the network." },
  { day: 2, likelihood: 17, signal: "Small-ticket declines elsewhere: low-funds pattern continues." },
  { day: 3, likelihood: 24, signal: "Card still active, issuer responding normally." },
  { day: 4, likelihood: 38, signal: "First approved low-value spend seen since the decline." },
  { day: 5, likelihood: 64, signal: "Approvals increasing; matches the cardholder's usual monthly cycle." },
  { day: 6, likelihood: 91, signal: "Strong approval signals. Optimal retry window opened." },
];

export const DEFAULT_THRESHOLD = 80;

export type PopWebhook = {
  id: string;
  type: "pop.retry_window.opened";
  created: string;
  data: {
    watchId: string;
    merchantId: string;
    customerRef: string;
    card: { brand: "MASTERCARD"; last4: string };
    original: {
      orderId: string;
      transactionId: string;
      amount: number;
      currency: string;
      responseCode: string;
      declinedAt: string;
    };
    agreement: { id: string; type: "RECURRING" };
    recommendation: {
      action: "RETRY_NOW";
      predictedApproval: number;
      windowExpiresAt: string;
    };
  };
};

export type RetryResult = {
  result: "SUCCESS" | "FAILURE" | "ERROR";
  gatewayCode: string;
  responseCode?: string;
  authorizationCode?: string;
  orderId: string;
  transactionId: string;
  source: "mock" | "live";
  request: { method: string; url: string; body: unknown };
  raw?: unknown;
  error?: string;
};

export const money = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
