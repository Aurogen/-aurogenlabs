import { Resend } from "resend";
import { AFFILIATE_COMMISSION_PCT } from "@/lib/promos";

const FROM = process.env.EMAIL_FROM?.trim() || "noreply@aurogenbio.com";

function getResend() {
  return new Resend(process.env.RESEND_API_KEY?.trim());
}

type SendPayload = Parameters<Resend["emails"]["send"]>[0];

/** Resend reports failures in the result instead of throwing; turn them into errors so they get logged. */
async function sendEmail(payload: SendPayload) {
  const result = await getResend().emails.send(payload);
  if (result.error) {
    const to = Array.isArray(payload.to) ? payload.to.join(", ") : payload.to;
    console.error(`Email to ${to} failed (from ${payload.from}):`, result.error.name, result.error.message);
    throw new Error(`Email failed: ${result.error.message}`);
  }
  return result;
}

interface OrderItem {
  name: string;
  concentration?: string;
  quantity: number;
  price: number;
}

/* ── Shared layout helpers ── */
const BODY = `margin:0;padding:0;background:#F6F6F8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;`;
const WRAP = `max-width:580px;margin:0 auto;padding:40px 20px;`;
const LOGO = `
  <div style="text-align:center;margin-bottom:32px;">
    <div style="display:inline-block;padding:8px 0;">
      <span style="font-weight:800;font-size:18px;letter-spacing:4px;color:#1D1D1F;">AUROGEN</span><span style="font-weight:800;font-size:11px;letter-spacing:5px;color:#0A84FF;margin-left:6px;">LABS</span>
    </div>
  </div>`;
const FOOTER = `
  <div style="text-align:center;padding-top:24px;border-top:1px solid rgba(0,0,0,0.07);margin-top:8px;">
    <p style="color:#9E9EA8;font-size:11px;margin:0 0 6px;">All products sold on this website are intended for research and identification purposes only. These products are not intended for human dosing, injection, or ingestion.</p>
    <p style="color:#9E9EA8;font-size:11px;margin:0;">© 2026 Aurogen Biotech · For research use only</p>
  </div>`;

function esc(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/* ── Order Confirmation ── */
export async function sendOrderConfirmation(to: string, order: {
  id: string;
  name: string;
  items: OrderItem[];
  total: number;
  address: string;
  date?: string;
  email?: string;
  discountCode?: string | null;
  discountAmount?: number | null;
  shipping?: number | null;
  paymentPending?: boolean;
}) {
  const subtotal = order.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const discount = order.discountAmount ?? 0;
  const placedOn = new Date(order.date ?? Date.now()).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const pending = order.paymentPending === true;

  const itemRows = order.items.map((i) => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid rgba(0,0,0,0.06);color:#1D1D1F;font-size:14px;">
        ${esc(i.name)}${i.concentration ? ` · ${esc(i.concentration)}` : ""}
        <div style="color:#9E9EA8;font-size:12px;margin-top:2px;">$${i.price.toFixed(2)} each</div>
      </td>
      <td style="padding:10px 0;border-bottom:1px solid rgba(0,0,0,0.06);color:#6E6E73;font-size:14px;text-align:center;">
        ×${i.quantity}
      </td>
      <td style="padding:10px 0;border-bottom:1px solid rgba(0,0,0,0.06);color:#1D1D1F;font-size:14px;text-align:right;font-weight:600;">
        $${(i.price * i.quantity).toFixed(2)}
      </td>
    </tr>
  `).join("");

  const heading = pending ? "Order Received" : "Order Confirmed";
  const intro = pending
    ? `Thanks, ${esc(order.name.split(" ")[0] || order.name)}. We&apos;ve reserved your items. Our team will contact you within 1 business day to complete payment, and your order ships as soon as payment is confirmed.`
    : "Payment received. Your research compounds are being prepared for shipment.";

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="${BODY}">
  <div style="${WRAP}">
    ${LOGO}

    <div style="text-align:center;margin-bottom:28px;">
      <h1 style="color:#1D1D1F;font-size:26px;font-weight:800;margin:0 0 8px;">${heading}</h1>
      <p style="color:#6E6E73;font-size:14px;line-height:1.6;margin:0;">${intro}</p>
    </div>

    <div style="background:#FFFFFF;border:1px solid rgba(0,0,0,0.08);border-radius:16px;overflow:hidden;margin-bottom:16px;">
      <table style="width:100%;border-collapse:collapse;border-bottom:1px solid rgba(0,0,0,0.06);">
        <tr>
          <td style="padding:14px 20px;color:#6E6E73;font-size:13px;">Order <span style="color:#0A84FF;font-family:monospace;font-weight:700;">#${esc(order.id)}</span></td>
          <td style="padding:14px 20px;color:#6E6E73;font-size:13px;text-align:right;">${placedOn}</td>
        </tr>
      </table>
      <div style="padding:16px 20px;">
        <table style="width:100%;border-collapse:collapse;">
          ${itemRows}
          <tr>
            <td colspan="2" style="padding:10px 0 4px;color:#6E6E73;font-size:13px;">Subtotal</td>
            <td style="padding:10px 0 4px;color:#1D1D1F;font-size:13px;text-align:right;">$${subtotal.toFixed(2)}</td>
          </tr>
          ${discount > 0 ? `<tr>
            <td colspan="2" style="padding:4px 0;color:#6E6E73;font-size:13px;">Discount${order.discountCode ? ` (${esc(order.discountCode)})` : ""}</td>
            <td style="padding:4px 0;color:#1B7A45;font-size:13px;text-align:right;">−$${discount.toFixed(2)}</td>
          </tr>` : ""}
          <tr>
            <td colspan="2" style="padding:4px 0;color:#6E6E73;font-size:13px;">Shipping</td>
            <td style="padding:4px 0;color:${order.shipping ? "#1D1D1F" : "#1B7A45"};font-size:13px;text-align:right;font-weight:600;">${order.shipping ? `$${order.shipping.toFixed(2)}` : "FREE"}</td>
          </tr>
          <tr>
            <td colspan="2" style="padding:8px 0 4px;color:#1D1D1F;font-size:16px;font-weight:700;">Total${pending ? " due" : ""}</td>
            <td style="padding:8px 0 4px;color:#1D1D1F;font-size:20px;font-weight:800;text-align:right;">$${order.total.toFixed(2)}</td>
          </tr>
        </table>
      </div>
    </div>

    <div style="background:#FFFFFF;border:1px solid rgba(0,0,0,0.08);border-radius:12px;padding:16px 20px;margin-bottom:16px;">
      <p style="color:#1D1D1F;font-weight:600;font-size:13px;margin:0 0 6px;">Shipping to</p>
      <p style="color:#6E6E73;font-size:13px;line-height:1.5;margin:0;">${esc(order.name)}<br>${esc(order.address)}</p>
      ${order.email ? `<p style="color:#9E9EA8;font-size:12px;margin:8px 0 0;">${esc(order.email)}</p>` : ""}
    </div>

    <div style="background:#FFFFFF;border:1px solid rgba(0,0,0,0.08);border-radius:12px;padding:16px 20px;margin-bottom:16px;">
      <p style="color:#1D1D1F;font-weight:600;font-size:13px;margin:0 0 6px;">What happens next</p>
      <p style="color:#6E6E73;font-size:13px;line-height:1.6;margin:0;">
        ${pending ? "1. We contact you to complete payment.<br>" : ""}${pending ? "2" : "1"}. Orders placed before 12:00 PM ET ship the same business day; you will get UPS tracking by email.<br>
        ${pending ? "3" : "2"}. Delivery takes 2–5 business days. A Certificate of Analysis for your lot is in the box.
      </p>
      <p style="margin:14px 0 0;"><a href="https://www.aurogenbio.com/account/orders" style="color:#0A84FF;font-size:13px;font-weight:600;text-decoration:none;">View your order →</a></p>
    </div>

    <div style="background:rgba(234,179,8,0.06);border:1px solid rgba(234,179,8,0.2);border-radius:10px;padding:12px 16px;margin-bottom:24px;">
      <p style="color:#9A6400;font-size:11px;margin:0;">For Research Use Only · Not for Human Consumption · Not a drug or supplement</p>
    </div>

    <p style="color:#9E9EA8;font-size:12px;text-align:center;margin:0 0 16px;">Questions? Reply to this email or write to support@aurogenbio.com</p>

    ${FOOTER}
  </div>
</body></html>`;

  return sendEmail({
    from: FROM,
    to,
    subject: `${heading} #${order.id} — Aurogen Biotech`,
    html,
  });
}

/* ── Newsletter Welcome ── */
export async function sendNewsletterWelcome(to: string) {
  const unsubUrl = `https://www.aurogenbio.com/api/newsletter/unsubscribe?email=${encodeURIComponent(to)}`;
  const html = `<!DOCTYPE html><html><body style="${BODY}">
  <div style="${WRAP}text-align:center;">
    ${LOGO}
    <h1 style="color:#1D1D1F;font-size:24px;font-weight:800;margin:0 0 12px;">You&apos;re on the list</h1>
    <p style="color:#6E6E73;font-size:15px;line-height:1.6;margin:0 0 28px;">
      Expect new peptides, lab guides, and exclusive offers — no spam, ever.
    </p>
    <a href="https://www.aurogenbio.com/shop" style="display:inline-block;background:#0A84FF;color:#ffffff;font-weight:700;font-size:14px;letter-spacing:0.5px;padding:14px 32px;border-radius:100px;text-decoration:none;">Browse Compounds</a>
    <p style="color:#9E9EA8;font-size:11px;margin:28px 0 0;">© 2026 Aurogen Biotech · <a href="${unsubUrl}" style="color:#9E9EA8;">Unsubscribe</a></p>
  </div>
</body></html>`;

  return sendEmail({
    from: FROM,
    to,
    subject: "Welcome to Aurogen Biotech — You're on the list",
    html,
  });
}

/* ── Waitlist Confirmation ── */
export async function sendWaitlistConfirmation(to: string, productName: string) {
  const html = `<!DOCTYPE html><html><body style="${BODY}">
  <div style="${WRAP}text-align:center;">
    ${LOGO}
    <h1 style="color:#1D1D1F;font-size:24px;font-weight:800;margin:0 0 12px;">You&apos;re on the waitlist</h1>
    <div style="background:#FFFFFF;border:1px solid rgba(0,0,0,0.08);border-radius:12px;padding:16px;margin:0 0 20px;">
      <p style="color:#0A84FF;font-weight:600;font-size:15px;margin:0;">${esc(productName)}</p>
      <p style="color:#9E9EA8;font-size:12px;margin:4px 0 0;">Out of stock · You&apos;ll be notified first when it&apos;s back</p>
    </div>
    <p style="color:#6E6E73;font-size:14px;line-height:1.6;margin:0 0 24px;">
      We&apos;ll email you the moment this compound is back in stock.
    </p>
    <a href="https://www.aurogenbio.com/shop" style="display:inline-block;background:#0A84FF;color:#ffffff;font-weight:700;font-size:14px;padding:14px 32px;border-radius:100px;text-decoration:none;">Browse Products</a>
    ${FOOTER}
  </div>
</body></html>`;

  return sendEmail({
    from: FROM,
    to,
    subject: `Back in stock alert set — ${productName}`,
    html,
  });
}

/* ── Admin Order Notification ── */
export async function sendAdminOrderNotification(order: {
  id: string;
  name: string;
  email: string;
  address: string;
  items: OrderItem[];
  total: number;
  shippingMethod?: string | null;
}) {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) return;

  const itemLines = order.items
    .map((i) => `${esc(i.name)} ${esc(i.concentration ?? "")} ×${i.quantity} — $${(i.price * i.quantity).toFixed(2)}`)
    .join("<br>");

  const html = `<!DOCTYPE html><html>
<body style="font-family:sans-serif;background:#F6F6F8;padding:20px;">
  <div style="max-width:500px;margin:0 auto;background:#fff;border-radius:12px;padding:24px;border:1px solid rgba(0,0,0,0.08);">
    <h2 style="margin:0 0 16px;color:#1D1D1F;">New Order — #${esc(order.id)}</h2>
    <p style="color:#1D1D1F;"><strong>Customer:</strong> ${esc(order.name)} (${esc(order.email)})</p>
    <p style="color:#1D1D1F;"><strong>Ship to:</strong> ${esc(order.address)}</p>
    <p style="color:#1D1D1F;"><strong>Shipping:</strong> ${order.shippingMethod === "overnight" ? '<span style="color:#B45309;font-weight:700;">UPS OVERNIGHT — ship today</span>' : "UPS Standard"}</p>
    <p style="color:#1D1D1F;"><strong>Items:</strong><br>${itemLines}</p>
    <p style="font-size:18px;font-weight:700;border-top:1px solid rgba(0,0,0,0.08);padding-top:12px;margin-top:12px;color:#1B7A45;">
      Total: $${order.total.toFixed(2)}
    </p>
    <p style="color:#9E9EA8;font-size:12px;">Aurogen Biotech — Internal notification</p>
  </div>
</body></html>`;

  return sendEmail({
    from: FROM,
    to: adminEmail,
    subject: `${order.shippingMethod === "overnight" ? "[OVERNIGHT] " : ""}New order #${order.id} — $${order.total.toFixed(2)} — ${order.name}`,
    html,
  });
}

/* ── Admin: products sold out or running low after a sale ── */
export async function sendAdminStockAlert(products: { name: string; concentration: string; stock_count: number }[]) {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail || products.length === 0) return;

  const soldOut = products.filter((p) => p.stock_count <= 0);
  const rows = products
    .map((p) => `<tr>
      <td style="padding:8px 0;border-bottom:1px solid rgba(0,0,0,0.06);color:#1D1D1F;">${esc(p.name)} ${esc(p.concentration)}</td>
      <td style="padding:8px 0;border-bottom:1px solid rgba(0,0,0,0.06);text-align:right;font-weight:700;color:${p.stock_count <= 0 ? "#C0392B" : "#B26A00"};">
        ${p.stock_count <= 0 ? "Sold out" : `${p.stock_count} left`}
      </td></tr>`)
    .join("");

  const html = `<!DOCTYPE html><html>
<body style="font-family:sans-serif;background:#F6F6F8;padding:20px;">
  <div style="max-width:500px;margin:0 auto;background:#fff;border-radius:12px;padding:24px;border:1px solid rgba(0,0,0,0.08);">
    <h2 style="margin:0 0 8px;color:#1D1D1F;">${soldOut.length ? "Product sold out" : "Low stock"}</h2>
    <p style="color:#6E6E73;margin:0 0 16px;">${soldOut.length ? "Sold-out products are now shown as out of stock on the store." : "These products are running low."} Update the units in Admin &gt; Products when you restock.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;">${rows}</table>
    <p style="color:#9E9EA8;font-size:12px;margin-top:16px;">Aurogen Biotech — Internal notification</p>
  </div>
</body></html>`;

  return sendEmail({
    from: FROM,
    to: adminEmail,
    subject: soldOut.length
      ? `Sold out: ${soldOut.map((p) => `${p.name} ${p.concentration}`).join(", ")}`
      : `Low stock: ${products.map((p) => `${p.name} ${p.concentration} (${p.stock_count})`).join(", ")}`,
    html,
  });
}

/* ── Admin: a paid order asked for more units than were left ── */
export async function sendAdminOversold(
  orderId: string,
  products: { name: string; concentration: string; wanted: number; available: number }[],
) {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail || products.length === 0) return;
  const rows = products
    .map((p) => `<tr>
      <td style="padding:8px 0;border-bottom:1px solid rgba(0,0,0,0.06);color:#1D1D1F;">${esc(p.name)} ${esc(p.concentration)}</td>
      <td style="padding:8px 0;border-bottom:1px solid rgba(0,0,0,0.06);text-align:right;color:#C0392B;font-weight:700;">ordered ${p.wanted}, had ${Math.max(0, p.available)}</td></tr>`)
    .join("");
  const html = `<!DOCTYPE html><html>
<body style="font-family:sans-serif;background:#F6F6F8;padding:20px;">
  <div style="max-width:500px;margin:0 auto;background:#fff;border-radius:12px;padding:24px;border:1px solid rgba(0,0,0,0.08);">
    <h2 style="margin:0 0 8px;color:#C0392B;">Order #${esc(orderId)} is short on stock</h2>
    <p style="color:#6E6E73;margin:0 0 16px;">This order was paid, but there were not enough units left. Contact the customer, then ship a partial order, wait for restock, or refund it in Square.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;">${rows}</table>
    <p style="color:#9E9EA8;font-size:12px;margin-top:16px;">Aurogen Biotech — Internal notification</p>
  </div>
</body></html>`;
  return sendEmail({ from: FROM, to: adminEmail, subject: `Action needed: order #${orderId} is short on stock`, html });
}

/* ── Admin: new partner application ── */
export async function sendAdminPartnerApplication(app: {
  name: string;
  email: string;
  answers: { label: string; value: string }[];
}) {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) return;
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.aurogenbio.com").replace(/\/$/, "");

  const rows = app.answers
    .map(
      (a) => `<p style="margin:0 0 10px;color:#1D1D1F;font-size:13px;"><strong>${esc(a.label)}</strong><br>
        <span style="color:#6E6E73;white-space:pre-wrap;">${esc(a.value || "—")}</span></p>`
    )
    .join("");

  const html = `<!DOCTYPE html><html>
<body style="font-family:sans-serif;background:#F6F6F8;padding:20px;">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:12px;padding:24px;border:1px solid rgba(0,0,0,0.08);">
    <h2 style="margin:0 0 16px;color:#1D1D1F;">New partner application</h2>
    <p style="color:#1D1D1F;margin:0 0 16px;"><strong>${esc(app.name)}</strong> (${esc(app.email)})</p>
    ${rows}
    <a href="${site}/admin" style="display:inline-block;margin-top:8px;background:#1D1D1F;color:#fff;font-weight:600;font-size:13px;padding:10px 20px;border-radius:100px;text-decoration:none;">Review in admin</a>
    <p style="color:#9E9EA8;font-size:12px;margin-top:16px;">Aurogen Biotech — Internal notification</p>
  </div>
</body></html>`;

  return sendEmail({
    from: FROM,
    to: adminEmail,
    subject: `New partner application — ${app.name}`,
    html,
  });
}

/* ── Waitlist Restock ── */
export async function sendWaitlistRestock(to: string, productName: string) {
  const html = `<!DOCTYPE html><html><body style="${BODY}">
  <div style="${WRAP}text-align:center;">
    ${LOGO}
    <h1 style="color:#1D1D1F;font-size:24px;font-weight:800;margin:0 0 12px;">Back in Stock</h1>
    <div style="background:#FFFFFF;border:1px solid rgba(0,0,0,0.08);border-radius:12px;padding:20px;margin:0 0 20px;">
      <p style="color:#0A84FF;font-weight:700;font-size:18px;margin:0 0 6px;">${esc(productName)}</p>
      <p style="color:#9E9EA8;font-size:13px;margin:0;">Available now — limited stock</p>
    </div>
    <p style="color:#6E6E73;font-size:15px;line-height:1.6;margin:0 0 28px;">
      You&apos;re one of the first to know. Don&apos;t wait — stock goes fast.
    </p>
    <a href="https://www.aurogenbio.com/shop" style="display:inline-block;background:#0A84FF;color:#ffffff;font-weight:700;font-size:14px;padding:14px 32px;border-radius:100px;text-decoration:none;">Order Now</a>
    <p style="color:#9E9EA8;font-size:11px;margin:28px 0 0;">© 2026 Aurogen Biotech · You received this because you joined the waitlist.</p>
  </div>
</body></html>`;

  return sendEmail({
    from: FROM,
    to,
    subject: `${productName} is back in stock — Aurogen Biotech`,
    html,
  });
}

/* ── Affiliate Approved ── */
export async function sendAffiliateApproved(
  to: string,
  name: string,
  opts: { code?: string; coupon?: string; commissionRate?: number; discountPct?: number } = {}
) {
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.aurogenbio.com").replace(/\/$/, "");
  const { code, coupon } = opts;
  const rate = opts.commissionRate ?? AFFILIATE_COMMISSION_PCT;
  const refLink = code ? `${site}/r/${encodeURIComponent(code)}` : null;
  const codeSection = code
    ? `<div style="background:#F6F6F8;border:1px solid rgba(0,0,0,0.08);border-radius:10px;padding:16px;margin:0 0 12px;text-align:center;">
        <p style="color:#9E9EA8;font-size:11px;text-transform:uppercase;letter-spacing:1px;margin:0 0 6px;">Your unique link</p>
        <a href="${refLink}" style="color:#0A84FF;font-size:15px;font-weight:700;word-break:break-all;text-decoration:none;">${esc(refLink ?? "")}</a>
      </div>
      ${coupon ? `<div style="background:#F6F6F8;border:1px solid rgba(0,0,0,0.08);border-radius:10px;padding:16px;margin:0 0 16px;text-align:center;">
        <p style="color:#9E9EA8;font-size:11px;text-transform:uppercase;letter-spacing:1px;margin:0 0 6px;">Your coupon code</p>
        <p style="color:#1D1D1F;font-family:monospace;font-weight:800;font-size:22px;margin:0 0 6px;letter-spacing:2px;">${esc(coupon)}</p>
        ${opts.discountPct ? `<p style="color:#6E6E73;font-size:12px;margin:0;">Gives your audience ${opts.discountPct}% off at checkout</p>` : ""}
      </div>` : ""}`
    : `<p style="color:#6E6E73;font-size:13px;margin:0 0 8px;">✓ &nbsp;We'll send your unique affiliate link within 24 hours</p>`;

  const html = `<!DOCTYPE html><html><body style="${BODY}">
  <div style="${WRAP}text-align:center;">
    ${LOGO}
    <h1 style="color:#1D1D1F;font-size:24px;font-weight:800;margin:0 0 12px;">You&apos;re approved!</h1>
    <p style="color:#6E6E73;font-size:15px;line-height:1.6;margin:0 0 20px;">
      Congrats ${esc(name)}! Your Aurogen Biotech affiliate account is active.
    </p>
    <div style="background:#FFFFFF;border:1px solid rgba(0,0,0,0.08);border-radius:12px;padding:20px;margin:0 0 24px;text-align:left;">
      <p style="color:#1D1D1F;font-weight:600;font-size:14px;margin:0 0 12px;">Your affiliate details:</p>
      ${codeSection}
      <p style="color:#6E6E73;font-size:13px;margin:0 0 8px;">✓ &nbsp;Earn ${rate}% commission on the products of every paid order made through your link or coupon (after the discount, shipping excluded)</p>
      <p style="color:#6E6E73;font-size:13px;margin:0 0 8px;">✓ &nbsp;Create an account with this email to track clicks, sales and commissions</p>
      <p style="color:#6E6E73;font-size:13px;margin:0;">✓ &nbsp;Purchases are credited to you for 30 days after someone clicks your link</p>
    </div>
    <a href="https://www.aurogenbio.com/account/affiliate" style="display:inline-block;background:#1D1D1F;color:#ffffff;font-weight:700;font-size:14px;padding:14px 32px;border-radius:100px;text-decoration:none;">View My Dashboard</a>
    ${FOOTER}
  </div>
</body></html>`;

  return sendEmail({
    from: FROM,
    to,
    subject: "Affiliate application approved — Aurogen Biotech",
    html,
  });
}

/* ── Affiliate Rejected ── */
export async function sendAffiliateRejected(to: string, name: string) {
  const html = `<!DOCTYPE html><html><body style="${BODY}">
  <div style="${WRAP}text-align:center;">
    ${LOGO}
    <h1 style="color:#1D1D1F;font-size:24px;font-weight:800;margin:0 0 12px;">Application Update</h1>
    <p style="color:#6E6E73;font-size:15px;line-height:1.6;margin:0 0 20px;">
      Hi ${name}, thank you for your interest in the Aurogen Biotech Affiliate Program.
    </p>
    <div style="background:#FFFFFF;border:1px solid rgba(0,0,0,0.08);border-radius:12px;padding:20px;margin:0 0 24px;">
      <p style="color:#6E6E73;font-size:14px;margin:0;line-height:1.6;">
        After reviewing your application, we&apos;re unable to move forward at this time. We appreciate your interest and encourage you to re-apply in the future.
      </p>
    </div>
    <a href="https://www.aurogenbio.com/shop" style="display:inline-block;background:#1D1D1F;color:#ffffff;font-weight:700;font-size:14px;padding:14px 32px;border-radius:100px;text-decoration:none;">Browse Compounds</a>
    ${FOOTER}
  </div>
</body></html>`;

  return sendEmail({
    from: FROM,
    to,
    subject: "Affiliate application update — Aurogen Biotech",
    html,
  });
}

/* ── Shipping Confirmation ── */
export async function sendShippingConfirmation(to: string, order: {
  id: string;
  name: string;
  tracking_number: string;
  tracking_url?: string;
}) {
  const trackingSection = order.tracking_url
    ? `<a href="${order.tracking_url}" style="display:inline-block;background:#0A84FF;color:#ffffff;font-weight:700;font-size:14px;padding:14px 32px;border-radius:100px;text-decoration:none;margin-top:16px;">Track Your Order</a>`
    : `<p style="color:#1D1D1F;font-size:14px;margin:16px 0 0;">Tracking #: <span style="color:#0A84FF;font-weight:700;font-family:monospace;">${order.tracking_number}</span></p>`;

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="${BODY}">
  <div style="${WRAP}text-align:center;">
    ${LOGO}

    <h1 style="color:#1D1D1F;font-size:26px;font-weight:800;margin:0 0 8px;">Your Order Shipped</h1>
    <p style="color:#6E6E73;font-size:14px;margin:0 0 28px;">Your research compounds are on the way.</p>

    <div style="background:#FFFFFF;border:1px solid rgba(0,0,0,0.08);border-radius:16px;padding:24px;margin-bottom:16px;">
      <p style="color:#6E6E73;font-size:13px;margin:0 0 6px;">Order</p>
      <p style="color:#0A84FF;font-family:monospace;font-weight:700;font-size:18px;margin:0 0 20px;">#${order.id}</p>
      <div style="background:#F6F6F8;border:1px solid rgba(0,0,0,0.08);border-radius:10px;padding:16px;">
        <p style="color:#9E9EA8;font-size:11px;margin:0 0 4px;text-transform:uppercase;letter-spacing:1px;">Tracking Number</p>
        <p style="color:#1D1D1F;font-family:monospace;font-weight:700;font-size:16px;margin:0;">${order.tracking_number}</p>
      </div>
      ${trackingSection}
    </div>

    ${FOOTER}
  </div>
</body></html>`;

  return sendEmail({
    from: FROM,
    to,
    subject: `Your order #${order.id} has shipped — Aurogen Biotech`,
    html,
  });
}

/* ── Affiliate Received ── */
export async function sendAffiliateReceived(to: string, name: string) {
  const html = `<!DOCTYPE html><html><body style="${BODY}">
  <div style="${WRAP}text-align:center;">
    ${LOGO}
    <h1 style="color:#1D1D1F;font-size:24px;font-weight:800;margin:0 0 12px;">Application Received</h1>
    <p style="color:#6E6E73;font-size:15px;line-height:1.6;margin:0 0 20px;">
      Hi ${esc(name)}, thanks for applying to the Aurogen Biotech Partner Program.
    </p>
    <div style="background:#FFFFFF;border:1px solid rgba(0,0,0,0.08);border-radius:12px;padding:20px;margin:0 0 24px;text-align:left;">
      <p style="color:#1D1D1F;font-weight:600;font-size:14px;margin:0 0 12px;">What happens next:</p>
      <p style="color:#6E6E73;font-size:13px;margin:0 0 8px;">✓ &nbsp;Our team reviews every application personally</p>
      <p style="color:#6E6E73;font-size:13px;margin:0 0 8px;">✓ &nbsp;You&apos;ll receive your unique affiliate link and coupon code</p>
      <p style="color:#6E6E73;font-size:13px;margin:0;">✓ &nbsp;If approved, you earn commission on every sale made through your link or coupon</p>
    </div>
    ${FOOTER}
  </div>
</body></html>`;

  return sendEmail({
    from: FROM,
    to,
    subject: "Partner application received — Aurogen Biotech",
    html,
  });
}
