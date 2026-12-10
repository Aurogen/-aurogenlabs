import { getServiceClient } from "@/lib/supabase-server";
import { recordDiscountUse } from "@/lib/pricing";
import { takeStock } from "@/lib/stock";
import { sendOrderConfirmation, sendAdminOrderNotification } from "@/lib/email";
import { syncOrderToQuickBooks } from "@/lib/quickbooks";
import { trackOrderPlaced } from "@/lib/klaviyo";
import { captureServerEvent } from "@/lib/posthog";

/**
 * Marks an order paid once the card processor (Stripe or Square) confirms the payment, then
 * takes the stock, counts the discount use and sends the emails. Only the first confirmation
 * does anything: processor retries find the order already paid and stop.
 * Throws on a database error so the processor retries the webhook later.
 */
export async function markOrderPaid(orderId: string, opts: { amountTotal?: number | null; discountCodeId?: string | null } = {}) {
  const { data: order, error } = await getServiceClient()
    .from("orders")
    .update({
      payment_status: "paid",
      status: "processing",
      ...(opts.amountTotal != null ? { total: opts.amountTotal } : {}),
    })
    .eq("id", orderId)
    .neq("payment_status", "paid")
    .select("*")
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!order) return;

  const { id, name, email, address, items, total } = order;
  await recordDiscountUse(opts.discountCodeId || null);
  await takeStock(Array.isArray(items) ? items : [], id);

  const results = await Promise.allSettled([
    sendOrderConfirmation(email, {
      id,
      name,
      items,
      total: Number(total),
      address,
      date: order.created_at,
      email,
      discountCode: order.discount_code ?? null,
      discountAmount: order.discount_amount != null ? Number(order.discount_amount) : null,
      shipping: order.shipping_amount != null ? Number(order.shipping_amount) : null,
    }),
    sendAdminOrderNotification({ id, name, email, address, items, total: Number(total), shippingMethod: order.shipping_method ?? null }),
    syncOrderToQuickBooks({ id, name, email, items, total: Number(total) }),
    trackOrderPlaced({ id, name, email, items, total: Number(total) }),
  ]);
  results.forEach((r) => {
    if (r.status === "rejected") console.error("Post-payment task error:", r.reason);
  });
  captureServerEvent(email, "order_placed", { order_id: id, total: Number(total) });
}

/** Payment failed or the checkout expired: cancel the order unless it was already paid. */
export async function markOrderUnpaid(orderId: string, paymentStatus: "failed" | "expired") {
  await getServiceClient()
    .from("orders")
    .update({ status: "cancelled", payment_status: paymentStatus })
    .eq("id", orderId)
    .neq("payment_status", "paid");
}
