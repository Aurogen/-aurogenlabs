import { createHmac, timingSafeEqual } from "crypto";

// Square REST API, called with fetch (no SDK). Keys come from Vercel:
// SQUARE_ACCESS_TOKEN, SQUARE_LOCATION_ID, SQUARE_ENVIRONMENT ("sandbox" | "production"),
// SQUARE_WEBHOOK_SIGNATURE_KEY and SQUARE_WEBHOOK_URL (the exact URL saved in Square).
const SQUARE_VERSION = "2024-01-18";

const clean = (v?: string) => v?.replace(/\s/g, "") || undefined;

export function squareConfigured() {
  return !!(clean(process.env.SQUARE_ACCESS_TOKEN) && clean(process.env.SQUARE_LOCATION_ID));
}

/**
 * Which processor takes card payments: Square when PAYMENT_PROVIDER=square and its keys are set.
 * While testing, SQUARE_TEST_EMAILS (comma-separated) sends only those buyers to Square and
 * everyone else keeps paying with Stripe.
 */
export function squareEnabled(buyerEmails: string[] = []) {
  if (!squareConfigured()) return false;
  if (process.env.PAYMENT_PROVIDER?.trim().toLowerCase() === "square") return true;
  const testers = (process.env.SQUARE_TEST_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return buyerEmails.some((e) => testers.includes(e.trim().toLowerCase()));
}

function baseUrl() {
  return process.env.SQUARE_ENVIRONMENT?.trim().toLowerCase() === "production"
    ? "https://connect.squareup.com"
    : "https://connect.squareupsandbox.com";
}

export class SquareError extends Error {
  constructor(message: string, readonly detail?: string) {
    super(message);
  }
}

async function squareFetch<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${clean(process.env.SQUARE_ACCESS_TOKEN)}`,
      "Square-Version": SQUARE_VERSION,
      "Content-Type": "application/json",
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errs = (data?.errors ?? []) as { code?: string; detail?: string; field?: string }[];
    throw new SquareError(`Square ${res.status}`, errs.map((e) => [e.code, e.detail, e.field].filter(Boolean).join(": ")).join(" · "));
  }
  return data as T;
}

const money = (amount: number) => ({ amount: Math.round(amount * 100), currency: "USD" });

/**
 * Creates a Square hosted checkout for one of our orders and returns its URL. The Square order
 * carries our order id (reference_id + metadata) so the webhook can find it again.
 */
export async function createSquareCheckout(o: {
  id: string;
  email: string;
  lines: { name: string; concentration: string; quantity: number; price: number }[];
  discount: { code: string; amount: number; codeId: string | null } | null;
  shipping: { label: string; amount: number };
  redirectUrl: string;
}) {
  const lineItems = o.lines.map((l) => ({
    name: `${l.name} · ${l.concentration}`.slice(0, 255),
    quantity: String(l.quantity),
    base_price_money: money(l.price),
  }));
  if (o.shipping.amount > 0) {
    lineItems.push({ name: o.shipping.label, quantity: "1", base_price_money: money(o.shipping.amount) });
  }

  const create = (withEmail: boolean) => squareFetch<{ payment_link: { url: string; order_id: string } }>("/v2/online-checkout/payment-links", {
    method: "POST",
    body: {
      idempotency_key: `${o.id}-${Date.now()}`,
      order: {
        location_id: clean(process.env.SQUARE_LOCATION_ID),
        reference_id: o.id,
        line_items: lineItems,
        ...(o.discount && o.discount.amount > 0
          ? { discounts: [{ name: o.discount.code.slice(0, 255), type: "FIXED_AMOUNT", amount_money: money(o.discount.amount), scope: "ORDER" }] }
          : {}),
        // Square rejects empty metadata values.
        metadata: { order_id: o.id, ...(o.discount?.codeId ? { discount_code_id: String(o.discount.codeId) } : {}) },
      },
      checkout_options: {
        redirect_url: o.redirectUrl,
        ask_for_shipping_address: false,
        accepted_payment_methods: { apple_pay: true, google_pay: true },
      },
      ...(withEmail ? { pre_populated_data: { buyer_email: o.email } } : {}),
      payment_note: `Aurogen order ${o.id}`,
    },
  });
  // Square rejects some addresses; the email only prefills the form, so retry without it.
  let data: Awaited<ReturnType<typeof create>>;
  try {
    data = await create(true);
  } catch (err) {
    if (err instanceof SquareError && /EMAIL/i.test(err.detail ?? "")) data = await create(false);
    else throw err;
  }
  return { url: data.payment_link.url, squareOrderId: data.payment_link.order_id };
}

export async function getSquareOrder(squareOrderId: string) {
  const data = await squareFetch<{ order: { id: string; reference_id?: string; metadata?: Record<string, string> } }>(
    `/v2/orders/${encodeURIComponent(squareOrderId)}`,
  );
  return data.order;
}

/** Square signs each webhook: base64 HMAC-SHA256 of (notification URL + raw body) with the signature key. */
export function verifySquareSignature(rawBody: string, signature: string | null) {
  const key = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY?.trim();
  const url = process.env.SQUARE_WEBHOOK_URL?.trim();
  if (!key || !url || !signature) return false;
  const expected = createHmac("sha256", key).update(url + rawBody).digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
