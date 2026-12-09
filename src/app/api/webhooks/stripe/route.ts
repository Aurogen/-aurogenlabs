import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { markOrderPaid, markOrderUnpaid } from "@/lib/order-paid";

export async function POST(req: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.replace(/[^A-Za-z0-9_]/g, "");
  if (!stripe || !secret) {
    console.error("Stripe webhook rejected: STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  // The signature is computed over the raw body, so read it as text before parsing.
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, req.headers.get("stripe-signature") ?? "", secret);
  } catch (err) {
    console.error("Stripe webhook signature error:", (err as Error).message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      if (session.payment_status === "paid") await markPaid(session);
      break;
    }
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired": {
      const session = event.data.object;
      const orderId = session.metadata?.order_id ?? session.client_reference_id;
      if (orderId) await markOrderUnpaid(orderId, event.type === "checkout.session.expired" ? "expired" : "failed");
      break;
    }
  }

  return NextResponse.json({ received: true });
}

async function markPaid(session: Stripe.Checkout.Session) {
  const orderId = session.metadata?.order_id ?? session.client_reference_id;
  if (!orderId) {
    console.error("Stripe session without order id:", session.id);
    return;
  }
  try {
    await markOrderPaid(orderId, {
      amountTotal: session.amount_total != null ? session.amount_total / 100 : null,
      discountCodeId: session.metadata?.discount_code_id || null,
    });
  } catch (err) {
    console.error("Stripe webhook order update error:", (err as Error).message);
    throw err; // non-2xx makes Stripe retry later
  }
}
