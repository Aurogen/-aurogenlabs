import { getServiceClient } from "@/lib/supabase-server";
import { PRODUCTS } from "@/data/products";
import { findAffiliateByCoupon } from "@/lib/affiliates";
import { shippingFor, type ShippingMethod } from "@/lib/shipping";
import {
  FIRST_ORDER_CODE, FIRST_ORDER_PCT,
} from "@/lib/promos";

const round2 = (n: number) => Math.round(n * 100) / 100;
const MAX_QTY_PER_LINE = 50;

export interface DiscountResult {
  valid: true;
  code: string;
  type: "percentage" | "fixed";
  value: number;
  discount_amount: number;
  code_id: string | null;
  referral: boolean;
  /** Store codes can also waive shipping (discount_codes.free_shipping). */
  free_shipping?: boolean;
}

/** Order statuses that mean the customer actually bought something. */
const PAID_STATUSES = ["paid", "processing", "shipped", "delivered"];

/** Signed-in buyer: their account id and its email addresses. */
export interface Buyer {
  userId: string;
  emails: string[];
}

/** Has this account, or any of its emails, already paid for an order? */
async function hasPaidOrder(userId: string, emails: string[]) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return false;
  const q = (v: string) => `"${v.replace(/["\\]/g, "")}"`;
  const anyOf = [`user_id.eq.${q(userId)}`, ...emails.map((e) => `email.ilike.${q(e.trim())}`)].join(",");
  const { count, error } = await getServiceClient()
    .from("orders")
    .select("id", { count: "exact", head: true })
    .or(anyOf)
    .in("status", PAID_STATUSES);
  if (error) throw new Error(`Order history lookup failed: ${error.message}`);
  return (count ?? 0) > 0;
}

export interface DiscountContext {
  /** Email typed at checkout. */
  email?: string | null;
  /** Signed-in account: the first-order promo needs one. */
  buyer?: Buyer | null;
  /** Priced cart lines. */
  lines?: { slug: string; goals?: string[] | null; quantity: number; price: number }[];
}

/**
 * Checks a code against the built-in promos, then store promos, then influencer coupons, and
 * prices the discount for the given subtotal. Shared by the checkout preview and order creation
 * so they always agree. An order carries a single code, so discounts never stack.
 */
export async function evaluateDiscount(
  rawCode: string,
  subtotal: number,
  ctx: DiscountContext = {}
): Promise<DiscountResult | { valid: false; error: string }> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { valid: false, error: "No code provided" };

  if (code === FIRST_ORDER_CODE) {
    // Tied to the account, not to whatever email is typed: create an account or sign in to use it.
    if (!ctx.buyer?.userId) return { valid: false, error: "Create an account or sign in to use the first-order discount" };
    const emails = [...new Set([...ctx.buyer.emails, ctx.email ?? ""].map((e) => e.trim().toLowerCase()).filter(Boolean))];
    if (await hasPaidOrder(ctx.buyer.userId, emails)) return { valid: false, error: "The first-order discount is only for your first purchase" };
    return {
      valid: true, code, type: "percentage", value: FIRST_ORDER_PCT,
      discount_amount: round2((subtotal * FIRST_ORDER_PCT) / 100), code_id: null, referral: false,
    };
  }

  const supabase = getServiceClient();
  const { data } = await supabase
    .from("discount_codes")
    .select("*")
    .eq("code", code)
    .eq("active", true)
    .maybeSingle();

  if (!data) {
    // Not a store promo — it may be an influencer's personal coupon.
    const affiliate = await findAffiliateByCoupon(code);
    if (!affiliate) return { valid: false, error: "Invalid or expired code" };
    const pct = Number(affiliate.customer_discount_pct) || 0;
    return {
      valid: true,
      code,
      type: "percentage",
      value: pct,
      discount_amount: round2((subtotal * pct) / 100),
      code_id: null,
      referral: true,
    };
  }

  // Private codes (allowed_emails set) only work for those signed-in accounts; others see it as invalid.
  const allowed: string[] = Array.isArray(data.allowed_emails)
    ? data.allowed_emails.map((e: string) => String(e).trim().toLowerCase()).filter(Boolean)
    : [];
  if (allowed.length) {
    const mine = (ctx.buyer?.emails ?? []).map((e) => e.trim().toLowerCase());
    if (!mine.some((e) => allowed.includes(e))) return { valid: false, error: "Invalid or expired code" };
  }

  if (data.expires_at && new Date(data.expires_at) < new Date()) {
    return { valid: false, error: "This code has expired" };
  }
  if (data.max_uses != null && Number(data.used_count ?? 0) >= data.max_uses) {
    return { valid: false, error: "This code has reached its usage limit" };
  }
  if (data.min_order && subtotal < Number(data.min_order)) {
    return { valid: false, error: `Minimum order of $${Number(data.min_order).toFixed(2)} required` };
  }

  const value = Number(data.value);
  const discount_amount =
    data.type === "percentage" ? (subtotal * value) / 100 : Math.min(value, subtotal);

  return {
    valid: true,
    code,
    type: data.type,
    value,
    discount_amount: round2(discount_amount),
    code_id: data.id,
    referral: false,
    free_shipping: data.free_shipping === true,
  };
}

export interface PricedLine {
  slug: string;
  goals: string[] | null;
  name: string;
  concentration: string;
  quantity: number;
  price: number;
  image: string | null;
}

interface CatalogRow {
  slug: string;
  goals: string[] | null;
  name: string;
  concentration: string;
  price: number;
  in_stock: boolean;
  /** Units on hand; null when the catalog has no stock count (static fallback). */
  stock_count: number | null;
  visible: boolean;
  image: string | null;
}

async function loadCatalog(slugs: string[]): Promise<Map<string, CatalogRow>> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return new Map(
      PRODUCTS.filter((p) => slugs.includes(p.slug)).map((p) => [
        p.slug,
        { slug: p.slug, goals: p.goals, name: p.name, concentration: p.concentration, price: p.price, in_stock: p.inStock, stock_count: null, visible: true, image: p.image ?? null },
      ])
    );
  }
  const { data, error } = await getServiceClient()
    .from("products")
    .select("slug, goals, name, concentration, price, in_stock, stock_count, visible, image")
    .in("slug", slugs);
  if (error) throw new Error(`Catalog lookup failed: ${error.message}`);
  return new Map((data ?? []).map((r) => [r.slug, { ...r, price: Number(r.price), stock_count: r.stock_count == null ? null : Number(r.stock_count) } as CatalogRow]));
}

/**
 * Prices a cart from the database. Client-sent prices and totals are never trusted.
 */
export async function priceOrder(
  rawItems: { slug?: unknown; quantity?: unknown }[],
  discountCode?: string | null,
  email?: string | null,
  shippingMethod: ShippingMethod = "standard",
  buyer: Buyer | null = null
): Promise<
  | {
      ok: true;
      lines: PricedLine[];
      subtotal: number;
      discount: DiscountResult | null;
      /** Merchandise after discount: the base for affiliate commission. */
      goodsTotal: number;
      shipping: number;
      /** What the customer pays: goods + shipping. */
      total: number;
    }
  | { ok: false; error: string }
> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return { ok: false, error: "Your cart is empty" };

  // Merge duplicate lines and sanitize quantities.
  const qtyBySlug = new Map<string, number>();
  for (const item of rawItems) {
    const slug = typeof item.slug === "string" ? item.slug.trim() : "";
    const qty = Math.floor(Number(item.quantity));
    if (!slug || !Number.isFinite(qty) || qty < 1) return { ok: false, error: "Invalid cart item" };
    qtyBySlug.set(slug, (qtyBySlug.get(slug) ?? 0) + qty);
  }

  const catalog = await loadCatalog([...qtyBySlug.keys()]);
  const lines: PricedLine[] = [];
  for (const [slug, quantity] of qtyBySlug) {
    const p = catalog.get(slug);
    if (!p || !p.visible) return { ok: false, error: "A product in your cart is no longer available. Please remove it and try again." };
    if (!p.in_stock) return { ok: false, error: `${p.name} ${p.concentration} is out of stock. Please remove it to continue.` };
    if (quantity > MAX_QTY_PER_LINE) return { ok: false, error: `Maximum ${MAX_QTY_PER_LINE} units per product` };
    if (p.stock_count != null && quantity > p.stock_count) {
      return p.stock_count > 0
        ? { ok: false, error: `Only ${p.stock_count} left of ${p.name} ${p.concentration}. Please lower the quantity.` }
        : { ok: false, error: `${p.name} ${p.concentration} is out of stock. Please remove it to continue.` };
    }
    lines.push({ slug, goals: p.goals ?? null, name: p.name, concentration: p.concentration, quantity, price: p.price, image: p.image });
  }

  const subtotal = round2(lines.reduce((s, l) => s + l.price * l.quantity, 0));

  let discount: DiscountResult | null = null;
  if (discountCode && discountCode.trim()) {
    const result = await evaluateDiscount(discountCode, subtotal, { email, lines, buyer });
    if (!result.valid) return { ok: false, error: `Discount code: ${result.error}` };
    discount = result;
  }

  const goodsTotal = round2(Math.max(0, subtotal - (discount?.discount_amount ?? 0)));
  if (goodsTotal <= 0) return { ok: false, error: "Order total must be greater than zero" };
  // Free-shipping codes waive standard shipping only; overnight is always charged.
  const shipping = discount?.free_shipping && shippingMethod === "standard" ? 0 : shippingFor(goodsTotal, shippingMethod);

  return { ok: true, lines, subtotal, discount, goodsTotal, shipping, total: round2(goodsTotal + shipping) };
}

/** Counts one use of a store discount code (influencer coupons have no usage limit). */
export async function recordDiscountUse(codeId: string | null) {
  if (!codeId) return;
  const supabase = getServiceClient();
  // The column is used_count (the admin's Discounts tab shows it).
  const { data } = await supabase.from("discount_codes").select("used_count").eq("id", codeId).maybeSingle();
  if (!data) return;
  const { error } = await supabase.from("discount_codes").update({ used_count: (data.used_count ?? 0) + 1 }).eq("id", codeId);
  if (error) console.error("Discount uses increment error:", error.message);
}
