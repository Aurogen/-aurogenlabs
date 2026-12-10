import { NextRequest, NextResponse } from "next/server";
import { auth, currentUser, clerkClient } from "@clerk/nextjs/server";
import { getServiceClient } from "@/lib/supabase-server";
import { sendOrderConfirmation, sendAdminOrderNotification } from "@/lib/email";
import { resolveAttribution, REF_COOKIE } from "@/lib/affiliates";
import { priceOrder, recordDiscountUse } from "@/lib/pricing";
import { getStripe, stripeSecretKey, toCents } from "@/lib/stripe";
import { squareEnabled, createSquareCheckout, SquareError } from "@/lib/square";
import { DELIVERY_DAYS, isShippingMethod } from "@/lib/shipping";
import { takeStock } from "@/lib/stock";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, email, address, phone, sms_opt_in, company, research_field, ruo_ack, items: cartItems, discount_code, shipping_method } = body as {
      name?: string;
      email?: string;
      address?: string;
      phone?: string;
      sms_opt_in?: boolean;
      company?: string;
      research_field?: string;
      ruo_ack?: boolean;
      items?: { slug?: unknown; quantity?: unknown }[];
      discount_code?: string | null;
      shipping_method?: string;
    };
    const shippingMethod = isShippingMethod(shipping_method) ? shipping_method : "standard";

    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }

    const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
    const customerName = clean(name, 120);
    const customerEmail = clean(email, 200).toLowerCase();
    const shippingAddress = clean(address, 400);
    if (!customerName || !shippingAddress || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      return NextResponse.json({ error: "Please complete your name, email and shipping address." }, { status: 400 });
    }
    // US phone: 10 digits (a leading 1 is dropped). Needed by UPS and kept for customer contact.
    const phoneDigits = clean(phone, 40).replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
    if (!/^\d{10}$/.test(phoneDigits)) {
      return NextResponse.json({ error: "Please enter a valid 10-digit phone number." }, { status: 400 });
    }
    const customerPhone = `(${phoneDigits.slice(0, 3)}) ${phoneDigits.slice(3, 6)}-${phoneDigits.slice(6)}`;
    const smsOptIn = sms_opt_in === true;
    // Research-use requirements from the card processor: company, research field and acknowledgment.
    const companyName = clean(company, 120);
    const researchField = clean(research_field, 80);
    if (!companyName || !researchField) {
      return NextResponse.json({ error: "Please enter your company or institution and select your research field." }, { status: 400 });
    }
    if (ruo_ack !== true) {
      return NextResponse.json({ error: "Please confirm the products are for research purposes only." }, { status: 400 });
    }

    // Prices, stock and the discount are resolved from the database, never from the browser.
    const buyer = await currentUser();
    const buyerEmails = (buyer?.emailAddresses ?? []).filter((e) => e.verification?.status === "verified").map((e) => e.emailAddress);
    const priced = await priceOrder(cartItems ?? [], discount_code ?? null, customerEmail, shippingMethod, {
      userId,
      emails: buyerEmails,
    });
    if (!priced.ok) {
      return NextResponse.json({ error: priced.error }, { status: 400 });
    }
    const { total, goodsTotal, shipping, discount } = priced;
    // slug is kept so the paid order can take the units out of stock.
    const items = priced.lines.map(({ slug, name, concentration, quantity, price }) => ({ slug, name, concentration, quantity, price }));
    const discount_amount = discount?.discount_amount ?? null;

    const id = `ORD-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
    const date = new Date().toISOString();
    const status = "pending_payment";
    const payment_status = "pending";

    const supabase = getServiceClient();

    // Attribution is decided server-side: influencer coupon first, then the link cookie.
    const attribution = await resolveAttribution({
      couponCode: discount?.referral ? discount.code : null,
      refCookie: req.cookies.get(REF_COOKIE)?.value ?? null,
      buyerUserId: userId,
      buyerEmails,
    });
    // Commission is earned on merchandise, not on shipping.
    const commission_amount = attribution
      ? Math.round(goodsTotal * Number(attribution.affiliate.commission_rate) / 100 * 100) / 100
      : null;

    const row: Record<string, unknown> = {
      id,
      created_at: date,
      name: customerName,
      email: customerEmail,
      address: shippingAddress,
      items,
      total,
      status,
      payment_status,
      user_id: userId,
      ...(attribution
        ? {
            affiliate_code: attribution.affiliate.code,
            attribution_source: attribution.source,
            commission_amount,
            commission_status: "pending",
          }
        : {}),
      ...(discount ? { discount_code: discount.code, discount_amount } : {}),
      shipping_amount: shipping,
      shipping_method: shippingMethod,
      phone: customerPhone,
      sms_opt_in: smsOptIn,
      sms_opt_in_at: smsOptIn ? date : null,
      company: companyName,
      research_field: researchField,
      ruo_ack_at: date,
    };
    let { error } = await supabase.from("orders").insert(row);
    // Before the research-use migration runs, keep company and field readable on the address line.
    if (error && /company|research_field|ruo_ack_at/.test(error.message)) {
      delete row.company;
      delete row.research_field;
      delete row.ruo_ack_at;
      row.address = `${row.address} · ${companyName} · ${researchField}`;
      ({ error } = await supabase.from("orders").insert(row));
    }
    // Before the phone migration runs, keep the phone readable on the address line.
    if (error && /phone|sms_opt_in/.test(error.message)) {
      delete row.phone;
      delete row.sms_opt_in;
      delete row.sms_opt_in_at;
      row.address = `${shippingAddress} · Tel ${customerPhone}${smsOptIn ? " · SMS OK" : ""}`;
      ({ error } = await supabase.from("orders").insert(row));
    }
    // Orders must never fail because a newer migration hasn't been applied yet.
    if (error && /attribution_source|commission_status|shipping_amount|shipping_method/.test(error.message)) {
      delete row.attribution_source;
      delete row.commission_status;
      delete row.shipping_amount;
      delete row.shipping_method;
      ({ error } = await supabase.from("orders").insert(row));
    }

    if (error) {
      console.error("Order insert error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Keep the phone and SMS choice on the customer's account too (prefills the next checkout).
    // A Clerk hiccup must never block the order.
    try {
      const client = await clerkClient();
      await client.users.updateUserMetadata(userId, {
        publicMetadata: { phone: customerPhone },
        privateMetadata: { smsOptIn, ...(smsOptIn ? { smsOptInAt: date } : {}) },
      });
    } catch (err) {
      console.error("Clerk phone save error:", err);
    }

    // Card payment with Square (PAYMENT_PROVIDER=square): hosted checkout, confirmed by the Square webhook.
    if (squareEnabled([customerEmail, ...buyerEmails])) {
      try {
        const origin = req.nextUrl.origin;
        const link = await createSquareCheckout({
          id,
          email: customerEmail,
          lines: priced.lines,
          discount: discount && discount.discount_amount > 0
            ? { code: discount.code, amount: discount.discount_amount, codeId: discount.code_id ?? null }
            : null,
          shipping: {
            label: shippingMethod === "overnight" ? "UPS Next Day Air (overnight)" : "UPS Ground",
            amount: shipping,
          },
          redirectUrl: `${origin}/order-success?id=${encodeURIComponent(id)}&paid=1`,
        });
        return NextResponse.json({ success: true, id, total, shipping, items, date, checkoutUrl: link.url });
      } catch (err) {
        const detail = err instanceof SquareError ? err.detail : (err as Error).message;
        console.error("Square checkout error:", detail);
        await supabase.from("orders").update({ status: "cancelled", payment_status: "failed" }).eq("id", id);
        // Show Square's reason in sandbox, and while only the SQUARE_TEST_EMAILS testers use Square.
        const showDetail = process.env.SQUARE_ENVIRONMENT?.trim().toLowerCase() !== "production"
          || process.env.PAYMENT_PROVIDER?.trim().toLowerCase() !== "square";
        return NextResponse.json(
          { error: "We couldn't start the card payment. Please try again in a moment.", ...(showDetail ? { detail } : {}) },
          { status: 502 },
        );
      }
    }

    const stripe = getStripe();
    if (stripe) {
      // Card payment: send the customer to Stripe Checkout. Emails, discount usage and the
      // paid status are handled by the Stripe webhook once the payment succeeds.
      try {
        let couponId: string | undefined;
        if (discount && discount.discount_amount > 0) {
          const coupon = await stripe.coupons.create({
            amount_off: toCents(discount.discount_amount),
            currency: "usd",
            duration: "once",
            max_redemptions: 1,
            name: discount.code.slice(0, 40),
          });
          couponId = coupon.id;
        }

        const origin = req.nextUrl.origin;
        const session = await stripe.checkout.sessions.create({
          mode: "payment",
          client_reference_id: id,
          customer_email: customerEmail,
          line_items: priced.lines.map((l) => ({
            quantity: l.quantity,
            price_data: {
              currency: "usd",
              unit_amount: toCents(l.price),
              product_data: {
                name: `${l.name} · ${l.concentration}`,
                ...(l.image ? { images: [l.image] } : {}),
              },
            },
          })),
          ...(couponId ? { discounts: [{ coupon: couponId }] } : {}),
          shipping_options: [
            {
              shipping_rate_data: {
                type: "fixed_amount",
                display_name:
                  shippingMethod === "overnight" ? "UPS Next Day Air (overnight)" : shipping > 0 ? "UPS Standard" : "UPS Standard · Free",
                fixed_amount: { amount: toCents(shipping), currency: "usd" },
                delivery_estimate:
                  shippingMethod === "overnight"
                    ? { minimum: { unit: "business_day", value: 1 }, maximum: { unit: "business_day", value: 1 } }
                    : {
                        minimum: { unit: "business_day", value: DELIVERY_DAYS.min },
                        maximum: { unit: "business_day", value: DELIVERY_DAYS.max },
                      },
              },
            },
          ],
          metadata: { order_id: id, discount_code_id: discount?.code_id ?? "", shipping_method: shippingMethod },
          payment_intent_data: { metadata: { order_id: id } },
          success_url: `${origin}/order-success?id=${encodeURIComponent(id)}&paid=1`,
          cancel_url: `${origin}/checkout?canceled=1`,
        });

        const { error: sessionErr } = await supabase.from("orders").update({ stripe_session_id: session.id }).eq("id", id);
        if (sessionErr) console.error("Order session id save error:", sessionErr.message);

        return NextResponse.json({ success: true, id, total, shipping, items, date, checkoutUrl: session.url });
      } catch (err) {
        const e = err as { type?: string; code?: string; message?: string; detail?: { message?: string; code?: string } };
        const cause = e.detail?.message ?? e.detail?.code;
        console.error("Stripe checkout error:", e.type, e.code, e.message, cause);
        await supabase.from("orders").update({ status: "cancelled", payment_status: "failed" }).eq("id", id);
        // In test mode, surface Stripe's reason so setup problems can be fixed from the checkout page.
        const key = stripeSecretKey() ?? "";
        const testMode = key.startsWith("sk_test_");
        return NextResponse.json(
          {
            error: "We couldn't start the card payment. Please try again in a moment.",
            ...(testMode
              ? { detail: [e.type, e.code, e.message, cause, `key ${key.slice(0, 8)}… length ${key.length}`].filter(Boolean).join(" · ") }
              : {}),
          },
          { status: 502 },
        );
      }
    }

    await recordDiscountUse(discount?.code_id ?? null);
    await takeStock(items, id);

    // No card processor configured: the order is paid manually, so emails go out now.
    {
      const accountEmail = buyer?.primaryEmailAddress?.emailAddress ?? customerEmail;
      const results = await Promise.allSettled([
        sendOrderConfirmation(accountEmail, {
          id, name: customerName, items, total, address: shippingAddress, date, email: customerEmail,
          discountCode: discount?.code ?? null,
          discountAmount: discount_amount,
          shipping,
          paymentPending: true,
        }),
        sendAdminOrderNotification({ id, name: customerName, email: customerEmail, address: shippingAddress, items, total, shippingMethod }),
      ]);
      results.forEach((r) => {
        if (r.status === "rejected") console.error("Order email error:", r.reason);
      });
    }

    return NextResponse.json({ success: true, id, total, shipping, items, date });
  } catch (err) {
    console.error("Order POST error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const email = req.nextUrl.searchParams.get("email");
    if (!email) {
      return NextResponse.json({ error: "Email required" }, { status: 400 });
    }

    const user = await currentUser();
    const ownEmails = (user?.emailAddresses ?? []).map((e) => e.emailAddress.toLowerCase());
    if (!ownEmails.includes(email.toLowerCase())) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const supabase = getServiceClient();
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .eq("email", email)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Orders fetch error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const orders = (data ?? []).map((row) => ({
      id: row.id,
      date: row.created_at,
      name: row.name,
      email: row.email,
      items: row.items,
      total: row.total,
      status: row.status,
    }));

    return NextResponse.json({ orders });
  } catch (err) {
    console.error("Orders GET error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
