import { getServiceClient } from "@/lib/supabase-server";
import { sendAdminStockAlert, sendAdminOversold } from "@/lib/email";

/** Units at or below this count trigger a low-stock warning to the admin. */
export const LOW_STOCK_AT = 3;

interface StockRow {
  slug: string;
  name: string;
  concentration: string;
  stock_count: number;
  in_stock: boolean;
}

/**
 * Subtracts the units of a paid order and marks products out of stock at 0.
 * Never throws: a stock problem must not undo a paid order, it is logged and the admin is warned.
 */
export async function takeStock(items: { slug?: string; quantity: number }[], orderId?: string) {
  const lines = items.filter((i) => i.slug && i.quantity > 0).map((i) => ({ slug: i.slug as string, quantity: i.quantity }));
  if (lines.length === 0) return;

  // Stock is checked at checkout but taken at payment: two buyers can pay for the last unit.
  // The decrement stops at 0, so compare first and warn the admin about any shortfall.
  const { data: before } = await getServiceClient()
    .from("products")
    .select("slug, name, concentration, stock_count")
    .in("slug", lines.map((l) => l.slug));
  const short = (before ?? [])
    .map((p) => ({ ...p, wanted: lines.find((l) => l.slug === p.slug)?.quantity ?? 0 }))
    .filter((p) => p.stock_count != null && p.wanted > p.stock_count);
  if (short.length && orderId) {
    console.error("Oversold order", orderId, short);
    await sendAdminOversold(orderId, short.map((p) => ({ name: p.name, concentration: p.concentration, wanted: p.wanted, available: p.stock_count })))
      .catch((err) => console.error("Oversold email error:", err));
  }

  const { data, error } = await getServiceClient().rpc("decrement_stock", { p_items: lines });
  if (error) {
    console.error("Stock update failed (run supabase/migrations/stock_tracking.sql?):", error.message);
    return;
  }

  const low = ((data ?? []) as StockRow[]).filter((r) => r.stock_count <= LOW_STOCK_AT);
  if (low.length === 0) return;
  try {
    await sendAdminStockAlert(low);
  } catch (err) {
    console.error("Stock alert email error:", err);
  }
}
