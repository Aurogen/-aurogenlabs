import { NextResponse } from "next/server";
import { getSquareOrder, verifySquareSignature } from "@/lib/square";
import { markOrderPaid, markOrderUnpaid } from "@/lib/order-paid";

/** Square payment notifications: marks our order paid when the payment completes. */
export async function POST(req: Request) {
  const body = await req.text();
  if (!verifySquareSignature(body, req.headers.get("x-square-hmacsha256-signature"))) {
    console.error("Square webhook rejected: bad signature, or SQUARE_WEBHOOK_SIGNATURE_KEY / SQUARE_WEBHOOK_URL not set");
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: { type?: string; data?: { object?: { payment?: Record<string, unknown> } } };
  try {
    event = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }
  if (event.type !== "payment.created" && event.type !== "payment.updated") {
    return NextResponse.json({ received: true });
  }

  const payment = event.data?.object?.payment as
    | { status?: string; order_id?: string; total_money?: { amount?: number } }
    | undefined;
  if (!payment?.order_id) return NextResponse.json({ received: true });
  if (payment.status !== "COMPLETED" && payment.status !== "FAILED" && payment.status !== "CANCELED") {
    return NextResponse.json({ received: true });
  }

  try {
    const sqOrder = await getSquareOrder(payment.order_id);
    const orderId = sqOrder.metadata?.order_id || sqOrder.reference_id;
    if (!orderId) {
      console.error("Square payment without our order id:", payment.order_id);
      return NextResponse.json({ received: true });
    }
    if (payment.status === "COMPLETED") {
      await markOrderPaid(orderId, {
        amountTotal: payment.total_money?.amount != null ? payment.total_money.amount / 100 : null,
        discountCodeId: sqOrder.metadata?.discount_code_id || null,
      });
    } else {
      await markOrderUnpaid(orderId, "failed");
    }
  } catch (err) {
    console.error("Square webhook error:", err);
    return NextResponse.json({ error: "Retry" }, { status: 500 }); // Square retries non-2xx
  }
  return NextResponse.json({ received: true });
}
