import { NextResponse } from "next/server";
import type { RetryResult } from "@/lib/pop";

// Merchant-initiated retry of the declined recurring payment.
//   mode "mock": a POP-guided retry approves; a blind retry declines again.
//   mode "live": real MIT PAY against the Mastercard Gateway (MTF by default).

const HOST = process.env.GATEWAY_HOST ?? "mtf.gateway.mastercard.com";
const VERSION = process.env.GATEWAY_API_VERSION ?? "100";
const MERCHANT_ID = process.env.GATEWAY_MERCHANT_ID;
const PASSWORD = process.env.GATEWAY_API_PASSWORD;

type Body = {
  mode?: "mock" | "live";
  guided?: boolean;
  amount: number;
  currency?: string;
  token?: string;
  agreementId?: string;
  orderId: string;
  transactionId: string;
};

export async function GET() {
  return NextResponse.json({
    liveConfigured: Boolean(MERCHANT_ID && PASSWORD),
    host: HOST,
    version: VERSION,
    merchantId: MERCHANT_ID ?? null,
  });
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as Body | null;
  if (!b?.orderId || !b?.transactionId || !b?.amount) {
    return NextResponse.json({ error: "orderId, transactionId and amount are required" }, { status: 400 });
  }

  const currency = b.currency ?? process.env.GATEWAY_CURRENCY ?? "USD";
  const path = `/api/rest/version/${VERSION}/merchant/${MERCHANT_ID ?? "{merchantId}"}/order/${b.orderId}/transaction/${b.transactionId}`;
  const gatewayBody = {
    apiOperation: "PAY",
    agreement: { id: b.agreementId ?? "AGR-LF-2291", type: "RECURRING" },
    order: { amount: b.amount.toFixed(2), currency },
    sourceOfFunds: { token: b.token ?? "9876543210120008" },
    transaction: { source: "MERCHANT" },
  };
  const request = { method: "PUT", url: `https://${HOST}${path}`, body: gatewayBody };

  if (b.mode !== "live") {
    await new Promise((r) => setTimeout(r, 700));
    const ok = Boolean(b.guided);
    const result: RetryResult = {
      result: ok ? "SUCCESS" : "FAILURE",
      gatewayCode: ok ? "APPROVED" : "INSUFFICIENT_FUNDS",
      responseCode: ok ? "00" : "51",
      authorizationCode: ok ? String(100000 + Math.floor(Math.random() * 900000)) : undefined,
      orderId: b.orderId,
      transactionId: b.transactionId,
      source: "mock",
      request,
    };
    return NextResponse.json(result);
  }

  if (!MERCHANT_ID || !PASSWORD) {
    return NextResponse.json(
      { error: "Live mode needs GATEWAY_MERCHANT_ID and GATEWAY_API_PASSWORD set on the server." },
      { status: 501 },
    );
  }
  if (!b.token || !b.agreementId) {
    return NextResponse.json({ error: "Live mode needs a card token and agreement ID (see Settings)." }, { status: 400 });
  }

  try {
    const res = await fetch(request.url, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Basic " + Buffer.from(`merchant.${MERCHANT_ID}:${PASSWORD}`).toString("base64"),
      },
      body: JSON.stringify(gatewayBody),
      cache: "no-store",
    });
    const raw = await res.json().catch(() => ({}));
    const result: RetryResult = {
      result: raw.result ?? "ERROR",
      gatewayCode: raw.response?.gatewayCode ?? raw.error?.cause ?? `HTTP_${res.status}`,
      responseCode: raw.response?.acquirerCode,
      authorizationCode: raw.transaction?.authorizationCode,
      orderId: b.orderId,
      transactionId: b.transactionId,
      source: "live",
      request,
      raw,
      error: raw.error?.explanation,
    };
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: `Could not reach the Gateway: ${(e as Error).message}` }, { status: 502 });
  }
}
