import { NextRequest, NextResponse } from "next/server";
import { getServiceClient } from "@/lib/supabase-server";
import { isAdmin } from "@/lib/admin";
import { sendShippingConfirmation } from "@/lib/email";
import { takeStock } from "@/lib/stock";

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const supabase = getServiceClient();
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Only a live Shippo key buys real labels; with a test key the admin hides the label button.
  const labelsLive = process.env.SHIPPO_API_KEY?.trim().startsWith("shippo_live_") ?? false;
  return NextResponse.json({ orders: data ?? [], labelsLive });
}

const PAYMENT_METHODS = ["transfer", "cash", "zelle", "card", "square_link", "other"];

/**
 * Creates an order for a sale made outside the website (WhatsApp, phone, in store).
 * Prices come from the admin (deals can differ from the web price); names come from the catalog.
 * The units leave stock right away. No customer email is sent.
 */
export async function POST(req: NextRequest) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim().slice(0, 120);
  const phone = String(body?.phone ?? "").trim().slice(0, 40);
  const email = String(body?.email ?? "").trim().toLowerCase().slice(0, 200);
  const pickup = body?.fulfillment !== "ship";
  const address = pickup ? "In-store pickup" : String(body?.address ?? "").trim().slice(0, 400);
  const paid = body?.paid === true;
  const paymentMethod = PAYMENT_METHODS.includes(body?.payment_method) ? body.payment_method : "other";
  const notes = String(body?.notes ?? "").trim().slice(0, 500);
  const shipping = pickup ? 0 : Math.max(0, Math.round(Number(body?.shipping ?? 0) * 100) / 100 || 0);
  const lines: { slug: string; quantity: number; price: number }[] = (Array.isArray(body?.items) ? body.items : [])
    .map((i: { slug?: unknown; quantity?: unknown; price?: unknown }) => ({
      slug: String(i?.slug ?? ""),
      quantity: Math.floor(Number(i?.quantity)),
      price: Math.round(Number(i?.price) * 100) / 100,
    }))
    .filter((i: { slug: string; quantity: number; price: number }) => i.slug && i.quantity > 0 && i.quantity <= 999 && i.price >= 0);

  if (!name) return NextResponse.json({ error: "Customer name is required" }, { status: 400 });
  if (!pickup && !address) return NextResponse.json({ error: "Shipping address is required" }, { status: 400 });
  if (lines.length === 0) return NextResponse.json({ error: "Add at least one product" }, { status: 400 });

  const supabase = getServiceClient();
  const { data: products, error: pErr } = await supabase
    .from("products")
    .select("slug, name, concentration")
    .in("slug", lines.map((l) => l.slug));
  if (pErr) return NextResponse.json({ error: pErr.message }, { status: 500 });
  const bySlug = new Map((products ?? []).map((p) => [p.slug, p]));
  if (lines.some((l) => !bySlug.has(l.slug))) {
    return NextResponse.json({ error: "A product in this order no longer exists" }, { status: 400 });
  }

  const items = lines.map((l) => ({
    slug: l.slug,
    name: bySlug.get(l.slug)!.name,
    concentration: bySlug.get(l.slug)!.concentration,
    quantity: l.quantity,
    price: l.price,
  }));
  const goods = items.reduce((s, i) => s + i.price * i.quantity, 0);
  // Discount typed in by the admin (a store code or a custom one): a percent of the products or a fixed amount,
  // never more than the products. Shipping is not discounted. A code's use count is not changed.
  const d = body?.discount;
  const dType = d?.type === "fixed" ? "fixed" : "percentage";
  const dValue = Math.max(0, Number(d?.value) || 0);
  const rawDiscount = !d ? 0 : dType === "percentage" ? (goods * Math.min(dValue, 100)) / 100 : dValue;
  const discountAmount = Math.round(Math.min(rawDiscount, goods) * 100) / 100;
  const discountCode = discountAmount > 0
    ? (String(d?.code ?? "").trim().toUpperCase().slice(0, 40) || (dType === "percentage" ? `MANUAL ${dValue}%` : "MANUAL"))
    : null;
  const total = Math.round((goods - discountAmount + shipping) * 100) / 100;
  const id = `POS-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;

  const row: Record<string, unknown> = {
    id,
    created_at: new Date().toISOString(),
    name,
    email,
    address,
    items,
    total,
    status: "processing",
    payment_status: paid ? "paid" : "pending",
    shipping_amount: shipping,
    shipping_method: pickup ? "pickup" : "standard",
    ...(discountAmount > 0 ? { discount_code: discountCode, discount_amount: discountAmount } : {}),
    phone: phone || null,
    channel: "manual",
    payment_method: paymentMethod,
    notes: notes || null,
  };
  let { error } = await supabase.from("orders").insert(row);
  // Before the manual-orders migration runs, keep payment and notes readable on the address line.
  if (error && /channel|payment_method|notes/.test(error.message)) {
    delete row.channel;
    delete row.payment_method;
    delete row.notes;
    row.address = [address, `Payment: ${paymentMethod}${paid ? "" : " (not paid yet)"}`, notes].filter(Boolean).join(" · ");
    ({ error } = await supabase.from("orders").insert(row));
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await takeStock(items, id);
  return NextResponse.json({ success: true, id });
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { id, status, tracking_number, tracking_url } = body;
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }

  const supabase = getServiceClient();

  const updates: Record<string, unknown> = {};
  if (status) updates.status = status;
  if (body.payment_status === "paid" || body.payment_status === "pending") updates.payment_status = body.payment_status;
  if (tracking_number !== undefined) updates.tracking_number = tracking_number;
  if (tracking_url !== undefined) updates.tracking_url = tracking_url;
  if (status === "shipped") updates.shipped_at = new Date().toISOString();

  const { error } = await supabase.from("orders").update(updates).eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Send shipping email when tracking is saved
  if (status === "shipped" && tracking_number) {
    const { data: order } = await supabase
      .from("orders")
      .select("email, name")
      .eq("id", id)
      .single();
    if (order?.email) {
      await sendShippingConfirmation(order.email, {
        id,
        name: order.name,
        tracking_number,
        tracking_url: tracking_url || undefined,
      }).catch(() => {});
    }
  }

  return NextResponse.json({ success: true });
}
