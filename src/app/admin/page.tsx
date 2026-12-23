"use client";

import { useEffect, useState, useCallback } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import {
  Package,
  DollarSign,
  Users,
  Mail,
  Clock,
  CheckCircle2,
  Truck,
  AlertCircle,
  BarChart2,
  FlaskConical,
  ChevronDown,
  RefreshCw,
  Download,
  Bell,
  Check,
  Tag,
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Link2,
  Link2Off,
  ArrowDownToLine,
  Loader2,
  Printer,
} from "lucide-react";
import ProductsTab from "@/components/admin/ProductsTab";
import { CONTACT } from "@/lib/contact";
import AnalyticsTab from "@/components/admin/AnalyticsTab";
import AffiliatesTab from "@/components/admin/AffiliatesTab";

/* ─── Types ─────────────────────────────────────────────── */
interface OrderItem { name: string; concentration?: string; quantity: number; price: number }
interface Order {
  id: string;
  created_at: string;
  name: string;
  email: string;
  address: string;
  items: OrderItem[];
  total: number;
  status: string;
  tracking_number?: string;
  tracking_url?: string;
  shipped_at?: string;
  shipping_method?: string | null;
  payment_status?: string;
  label_url?: string | null;
  phone?: string | null;
  sms_opt_in?: boolean | null;
  company?: string | null;
  research_field?: string | null;
  channel?: string | null;
  payment_method?: string | null;
  notes?: string | null;
  discount_code?: string | null;
  discount_amount?: number | null;
}
interface Stats {
  totalOrders: number;
  totalRevenue: number;
  processingOrders: number;
  newsletterCount: number;
  affiliateCount: number;
  waitlistCount: number;
}
interface Subscriber { email: string; created_at?: string }
interface WaitlistEntry { email: string; product_name: string; created_at?: string }

/* ─── Status config ─────────────────────────────────────── */
const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  delivered: { label: "Delivered", color: "#1B7A45", bg: "rgba(27,122,69,0.08)", icon: CheckCircle2 },
  shipped: { label: "Shipped", color: "#0A84FF", bg: "rgba(10,132,255,0.08)", icon: Truck },
  processing: { label: "Processing", color: "#9A6400", bg: "rgba(234,179,8,0.08)", icon: Clock },
  pending: { label: "Pending", color: "#6E6E73", bg: "rgba(110,110,115,0.10)", icon: AlertCircle },
  pending_payment: { label: "Awaiting payment", color: "#6E6E73", bg: "rgba(110,110,115,0.10)", icon: AlertCircle },
  cancelled: { label: "Cancelled", color: "#C0392B", bg: "rgba(192,57,43,0.08)", icon: AlertCircle },
};

const ORDER_STATUSES = ["pending_payment", "pending", "processing", "shipped", "delivered", "cancelled"];

/** Order list views: what needs doing first. */
const ORDER_VIEWS = [
  { key: "toship", label: "To ship / pickup", match: (o: Order) => o.status === "processing" },
  { key: "shipped", label: "Shipped", match: (o: Order) => o.status === "shipped" || o.status === "delivered" },
  { key: "unpaid", label: "Unpaid", match: (o: Order) => o.status === "pending" || o.status === "pending_payment" },
  { key: "cancelled", label: "Cancelled", match: (o: Order) => o.status === "cancelled" },
  { key: "all", label: "All", match: () => true },
] as const;
type OrderView = (typeof ORDER_VIEWS)[number]["key"];

const PAYMENT_LABELS: Record<string, string> = {
  transfer: "Bank transfer",
  cash: "Cash",
  zelle: "Zelle",
  card: "Card (in store)",
  square_link: "Square payment link",
  other: "Other",
};

function fmt(d?: string) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/* ─── Main page ─────────────────────────────────────────── */
export default function AdminPage() {
  const { isLoaded, isSignedIn } = useUser();
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [tab, setTab] = useState<"orders" | "newsletter" | "affiliates" | "waitlist" | "products" | "discounts" | "analytics" | "quickbooks">("orders");
  const [stats, setStats] = useState<Stats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [labelsLive, setLabelsLive] = useState(false);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) { router.replace("/sign-in"); return; }
    fetch("/api/admin-check").then((r) => {
      if (r.ok) setAuthorized(true);
      else router.replace("/");
    });
  }, [isLoaded, isSignedIn, router]);

  const load = useCallback(async (quiet = false) => {
    quiet ? setRefreshing(true) : setLoading(true);
    try {
      const [s, o, n, w] = await Promise.all([
        fetch("/api/admin/stats").then((r) => r.json()),
        fetch("/api/admin/orders").then((r) => r.json()),
        fetch("/api/admin/newsletter").then((r) => r.json()),
        fetch("/api/admin/waitlist").then((r) => r.json()),
      ]);
      setStats(s);
      setOrders(o.orders ?? []);
      setLabelsLive(o.labelsLive === true);
      setSubscribers(n.subscribers ?? []);
      setWaitlist(w.entries ?? []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function updateOrderStatus(id: string, status: string) {
    await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)));
    load(true);
  }

  async function saveOrderTracking(id: string, tracking_number: string, tracking_url: string) {
    await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "shipped", tracking_number, tracking_url }),
    });
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, status: "shipped", tracking_number, tracking_url } : o))
    );
  }

  function onLabelCreated(id: string, label: { labelUrl: string; trackingNumber?: string; trackingUrl?: string }) {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === id
          ? { ...o, status: "shipped", label_url: label.labelUrl, tracking_number: label.trackingNumber, tracking_url: label.trackingUrl }
          : o,
      ),
    );
  }

  if (!isLoaded || !authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#F6F6F8" }}>
        <div className="w-8 h-8 border-2 border-gray-200 border-t-gray-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#F6F6F8" }}>
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-gray-200 border-t-gray-600 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm" style={{ color: "#6E6E73" }}>Loading admin data…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "#F6F6F8", color: "#1D1D1F" }}>
      {/* Header */}
      <div style={{ background: "#FFFFFF", borderBottom: "1px solid rgba(0,0,0,0.08)" }}>
        <div className="max-w-7xl mx-auto px-4 py-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold tracking-[0.25em] mb-0.5" style={{ color: "#6E6E73" }}>AUROGEN BIOTECH</p>
            <h1 className="text-xl font-bold" style={{ color: "#1D1D1F" }}>Admin Panel</h1>
          </div>
          <button
            onClick={() => load(true)}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-opacity hover:opacity-70 disabled:opacity-40"
            style={{ background: "#F6F6F8", border: "1px solid rgba(0,0,0,0.10)", color: "#1D1D1F" }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {/* Stats row */}
        {stats && (
          <div className="max-w-7xl mx-auto px-4 pb-5 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { icon: Package, label: "Orders", value: stats.totalOrders.toString() },
              { icon: DollarSign, label: "Revenue", value: `$${stats.totalRevenue.toFixed(0)}` },
              { icon: Clock, label: "Processing", value: stats.processingOrders.toString() },
              { icon: Mail, label: "Newsletter", value: stats.newsletterCount.toString() },
              { icon: Users, label: "Affiliates", value: stats.affiliateCount.toString() },
              { icon: FlaskConical, label: "Waitlist", value: stats.waitlistCount.toString() },
            ].map((s) => (
              <div
                key={s.label}
                className="p-4 rounded-xl text-center"
                style={{ background: "rgba(10,132,255,0.04)", border: "1px solid rgba(10,132,255,0.12)" }}
              >
                <s.icon className="w-4 h-4 mx-auto mb-1.5" style={{ color: "#6B7A8D" }} />
                <p className="font-bold text-lg leading-none" style={{ color: "#1D1D1F" }}>{s.value}</p>
                <p className="text-xs mt-1" style={{ color: "#6E6E73" }}>{s.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div className="max-w-7xl mx-auto px-4 flex gap-1 border-t" style={{ borderColor: "rgba(0,0,0,0.06)" }}>
          {(["orders", "analytics", "newsletter", "affiliates", "waitlist", "products", "discounts", "quickbooks"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="px-5 py-3 text-sm font-medium transition-all capitalize relative"
              style={{
                color: tab === t ? "#1D1D1F" : "#6E6E73",
                borderBottom: tab === t ? "2px solid #1D1D1F" : "2px solid transparent",
                marginBottom: -1,
              }}
            >
              {t === "orders"
                ? `Orders (${orders.length})`
                : t === "newsletter"
                ? `Newsletter (${subscribers.length})`
                : t === "affiliates"
                ? "Affiliates"
                : t === "waitlist"
                ? `Waitlist (${waitlist.length})`
                : t === "analytics"
                ? "Analytics"
                : t === "products"
                ? "Products"
                : t === "discounts"
                ? "Discounts"
                : "QuickBooks"}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {tab === "orders" && (
          <OrdersTab orders={orders} labelsLive={labelsLive} onStatusChange={updateOrderStatus} onSaveTracking={saveOrderTracking} onLabelCreated={onLabelCreated} onRefresh={() => load(true)} />
        )}
        {tab === "newsletter" && <NewsletterTab subscribers={subscribers} />}
        {tab === "affiliates" && <AffiliatesTab />}
        {tab === "waitlist" && <WaitlistTab entries={waitlist} />}
        {tab === "analytics" && <AnalyticsTab />}
        {tab === "products" && <ProductsTab />}
        {tab === "discounts" && <DiscountCodesTab />}
        {tab === "quickbooks" && <QuickBooksTab />}
      </div>
    </div>
  );
}

/* ─── Orders Tab ─────────────────────────────────────────── */
function TrackingForm({
  order,
  onSave,
}: {
  order: Order;
  onSave: (id: string, tracking_number: string, tracking_url: string) => Promise<void>;
}) {
  const [num, setNum] = useState(order.tracking_number ?? "");
  const [url, setUrl] = useState(order.tracking_url ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave() {
    if (!num.trim()) return;
    setSaving(true);
    await onSave(order.id, num.trim(), url.trim());
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div
      className="mt-3 p-3 rounded-xl flex flex-wrap gap-2 items-end"
      style={{ background: "rgba(10,132,255,0.04)", border: "1px solid rgba(10,132,255,0.15)" }}
    >
      <div className="flex-1 min-w-36">
        <p className="text-xs mb-1 font-medium" style={{ color: "#6E6E73" }}>Tracking #</p>
        <input
          value={num}
          onChange={(e) => setNum(e.target.value)}
          placeholder="1Z999AA10123456784"
          className="w-full px-3 py-1.5 rounded-lg text-xs border focus:outline-none"
          style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
        />
      </div>
      <div className="flex-1 min-w-36">
        <p className="text-xs mb-1 font-medium" style={{ color: "#6E6E73" }}>Tracking URL (optional)</p>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.ups.com/track?..."
          className="w-full px-3 py-1.5 rounded-lg text-xs border focus:outline-none"
          style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
        />
      </div>
      <button
        onClick={handleSave}
        disabled={saving || !num.trim()}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-75 disabled:opacity-40"
        style={{ background: saved ? "rgba(27,122,69,0.10)" : "#1D1D1F", color: saved ? "#1B7A45" : "#FFFFFF" }}
      >
        {saving ? "Saving…" : saved ? <><Check className="w-3 h-3" /> Saved</> : order.status === "shipped" ? "Update & notify" : <><Truck className="w-3 h-3" /> Mark shipped & notify</>}
      </button>
    </div>
  );
}

/** Prints a sample UPS label (Shippo test token only, never charged) to check the printer and setup. */
function TestLabelButton() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function run() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/shipping/label/test", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setMsg(data.error ?? "Couldn't create the test label.");
      else window.open(data.labelUrl, "_blank", "noopener");
    } catch {
      setMsg("Network error, try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={run}
        disabled={busy}
        title="Sample UPS label, not charged. Does not touch any order."
        className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-opacity hover:opacity-70 disabled:opacity-40"
        style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />}
        {busy ? "Creating…" : "Print test label"}
      </button>
      {msg && <span className="text-xs max-w-xs" style={{ color: "#DC2626" }}>{msg}</span>}
    </div>
  );
}

type ShipTo = { street1: string; street2?: string; city: string; state: string; zip: string };

/** Buy the UPS label for a paid order (one click) and print the 4×6 PDF. */
function LabelPanel({
  order,
  onCreated,
}: {
  order: Order;
  onCreated: (id: string, label: { labelUrl: string; trackingNumber?: string; trackingUrl?: string }) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fix, setFix] = useState<ShipTo | null>(null);
  const [weight, setWeight] = useState("1");
  const weightLb = Number(weight);
  const weightOk = weightLb > 0 && weightLb <= 150;
  const service = order.shipping_method === "overnight" ? "UPS Next Day Air" : "UPS Ground";

  async function create(address?: ShipTo) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/shipping/label", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id, weightLb, ...(address ? { address } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Couldn't create the label.");
        if (data.code === "address") setFix(data.parsed ?? address ?? { street1: "", city: "", state: "", zip: "" });
        return;
      }
      setFix(null);
      onCreated(order.id, data);
      window.open(data.labelUrl, "_blank", "noopener");
    } catch {
      setError("Network error, try again.");
    } finally {
      setBusy(false);
    }
  }

  const box = { background: "rgba(10,132,255,0.04)", border: "1px solid rgba(10,132,255,0.15)" };
  const input = "px-3 py-1.5 rounded-lg text-xs border focus:outline-none";
  const inputStyle = { background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" };

  if (order.label_url) {
    return (
      <div className="mt-3 p-3 rounded-xl flex flex-wrap items-center gap-3" style={box}>
        <a
          href={order.label_url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-75"
          style={{ background: "#1D1D1F", color: "#FFFFFF" }}
        >
          <Printer className="w-3.5 h-3.5" /> Print label (4×6)
        </a>
        {order.tracking_number && (
          <span className="text-xs" style={{ color: "#6E6E73" }}>
            {service} ·{" "}
            {order.tracking_url ? (
              <a href={order.tracking_url} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: "#1D1D1F" }}>
                {order.tracking_number}
              </a>
            ) : (
              <span style={{ color: "#1D1D1F" }}>{order.tracking_number}</span>
            )}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="mt-3 p-3 rounded-xl space-y-2" style={box}>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-1.5 text-xs" style={{ color: "#6E6E73" }}>
          Weight
          <input
            type="number"
            inputMode="decimal"
            min="0.1"
            max="150"
            step="0.1"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className={`${input} w-16`}
            style={inputStyle}
            aria-label="Package weight in pounds"
          />
          lb
        </label>
        <button
          onClick={() => create(fix ?? undefined)}
          disabled={busy || !weightOk}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-75 disabled:opacity-40"
          style={{ background: "#1D1D1F", color: "#FFFFFF" }}
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Truck className="w-3.5 h-3.5" />}
          {busy ? "Creating label…" : `Create UPS label · ${service.replace("UPS ", "")}`}
        </button>
        <span className="text-xs" style={{ color: "#6E6E73" }}>Weigh the packed box first. Buys the label, emails tracking to the customer and marks the order shipped.</span>
      </div>
      {error && <p className="text-xs" style={{ color: "#DC2626" }}>{error}</p>}
      {fix && (
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
          <input className={`${input} col-span-2 sm:col-span-3`} style={inputStyle} placeholder="Street" value={fix.street1}
            onChange={(e) => setFix({ ...fix, street1: e.target.value })} />
          <input className={`${input} col-span-2 sm:col-span-3`} style={inputStyle} placeholder="Apt / suite (optional)" value={fix.street2 ?? ""}
            onChange={(e) => setFix({ ...fix, street2: e.target.value })} />
          <input className={`${input} col-span-2 sm:col-span-3`} style={inputStyle} placeholder="City" value={fix.city}
            onChange={(e) => setFix({ ...fix, city: e.target.value })} />
          <input className={input} style={inputStyle} placeholder="ST" maxLength={2} value={fix.state}
            onChange={(e) => setFix({ ...fix, state: e.target.value.toUpperCase() })} />
          <input className={`${input} sm:col-span-2`} style={inputStyle} placeholder="ZIP" maxLength={10} value={fix.zip}
            onChange={(e) => setFix({ ...fix, zip: e.target.value })} />
        </div>
      )}
    </div>
  );
}

const escHtml = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** Opens a printable packing slip for one order (goes inside the box; no prices). */
function printPackingList(order: Order) {
  const w = window.open("", "_blank");
  if (!w) return;
  const origin = window.location.origin;
  const units = (order.items ?? []).reduce((n, i) => n + i.quantity, 0);
  const rows = (order.items ?? [])
    .map((i) => `<tr><td>${escHtml(i.name)}${i.concentration ? ` · ${escHtml(i.concentration)}` : ""}</td><td class="c">${escHtml(i.quantity)}</td><td class="c box"></td></tr>`)
    .join("");
  const pickup = order.shipping_method === "pickup";
  const method = pickup ? "In-store pickup" : order.shipping_method === "overnight" ? "UPS Next Day Air (overnight)" : "UPS Ground";
  const payment = order.payment_method
    ? `<br><span class="muted">Payment: ${escHtml(PAYMENT_LABELS[order.payment_method] ?? order.payment_method)}${order.payment_status === "paid" ? " · Paid" : " · Not paid yet"}</span>`
    : "";
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Packing list ${escHtml(order.id)}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:32px;font-size:13px}
  header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #16264A;padding-bottom:12px}
  header img{height:28px} .muted{color:#555} h1{font-size:18px;margin:18px 0 4px}
  .grid{display:flex;gap:32px;margin:12px 0 18px} .grid div{flex:1}
  table{width:100%;border-collapse:collapse;margin-top:8px} th,td{border-bottom:1px solid #ddd;padding:8px 6px;text-align:left}
  th{background:#f3f3f5;font-size:12px} .c{text-align:center;width:70px} .box{width:60px}
  .note{margin-top:22px;font-size:11px;line-height:1.5;color:#333;border-top:1px solid #ddd;padding-top:10px}
  @media print{body{margin:12mm}.noprint{display:none}}
</style></head><body>
<header>
  <div><img src="${origin}/brand/wordmark-navy.png" alt="Aurogen"><div class="muted" style="margin-top:6px">${escHtml(CONTACT.company)}<br>${escHtml(CONTACT.street)}, ${escHtml(CONTACT.city)}<br>${escHtml(CONTACT.phone)} · ${escHtml(CONTACT.email)}</div></div>
  <div style="text-align:right"><strong>PACKING LIST</strong><br>Order #${escHtml(order.id)}<br><span class="muted">${escHtml(fmt(order.created_at))}</span></div>
</header>
<div class="grid">
  <div><h1>${pickup ? "Customer" : "Ship to"}</h1>${escHtml(order.name)}${order.company ? `<br>${escHtml(order.company)}` : ""}${pickup ? "" : `<br>${escHtml(order.address)}`}${order.phone ? `<br>${escHtml(order.phone)}` : ""}${pickup && order.email ? `<br>${escHtml(order.email)}` : ""}</div>
  <div><h1>${pickup ? "Delivery" : "Shipping"}</h1>${escHtml(method)}<br><span class="muted">${units} ${units === 1 ? "unit" : "units"}</span>${payment}${order.tracking_number ? `<br>Tracking: ${escHtml(order.tracking_number)}` : ""}</div>
</div>
${order.notes ? `<p><strong>Notes:</strong> ${escHtml(order.notes)}</p>` : ""}
<table><thead><tr><th>Product</th><th class="c">Qty</th><th class="c">Packed</th></tr></thead><tbody>${rows}</tbody></table>
${pickup ? `<p style="margin-top:28px">Received by: ______________________________ &nbsp; Date: ______________</p>` : ""}
<div class="note">
  All products sold on this website are intended for research and identification purposes only. These products are not intended for human dosing, injection, or ingestion.<br>
  Certificates of Analysis: ${escHtml(origin.replace(/^https?:\/\//, ""))}/quality · Questions about this order: ${escHtml(CONTACT.email)} · ${escHtml(CONTACT.phone)}
</div>
<p class="noprint" style="margin-top:20px"><button onclick="window.print()">Print</button></p>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script>
</body></html>`);
  w.document.close();
}

function OrdersTab({
  orders,
  labelsLive,
  onStatusChange,
  onSaveTracking,
  onLabelCreated,
  onRefresh,
}: {
  orders: Order[];
  labelsLive: boolean;
  onStatusChange: (id: string, status: string) => void;
  onSaveTracking: (id: string, tracking_number: string, tracking_url: string) => Promise<void>;
  onLabelCreated: (id: string, label: { labelUrl: string; trackingNumber?: string; trackingUrl?: string }) => void;
  onRefresh: () => void;
}) {
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");

  async function markPaid(id: string) {
    await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, payment_status: "paid" }),
    });
    onRefresh();
  }
  const [view, setView] = useState<OrderView>("toship");
  const [open, setOpen] = useState<string | null>(null);

  const viewMatch = ORDER_VIEWS.find((v) => v.key === view)!.match;
  const filtered = orders.filter((o) => {
    const q = search.trim().toLowerCase();
    // A search looks through every order, whatever view is selected.
    if (q) return o.id.toLowerCase().includes(q) || o.name.toLowerCase().includes(q) || o.email.toLowerCase().includes(q);
    return viewMatch(o);
  });

  function exportCSV() {
    const headers = ["ID", "Date", "Name", "Email", "Phone", "SMS opt-in", "Company", "Research field", "Address", "Items", "Total", "Status"];
    const rows = filtered.map((o) => [
      o.id,
      fmt(o.created_at),
      o.name,
      o.email,
      o.phone ?? "",
      o.sms_opt_in ? "yes" : "no",
      o.company ?? "",
      o.research_field ?? "",
      o.address,
      (o.items ?? []).map((i) => `${i.name} x${i.quantity}`).join(" | "),
      o.total.toFixed(2),
      o.status,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Views */}
      <div className="flex flex-wrap gap-2">
        {ORDER_VIEWS.map((v) => {
          const count = orders.filter(v.match).length;
          const active = view === v.key && !search.trim();
          const urgent = v.key === "toship" && count > 0;
          return (
            <button
              key={v.key}
              onClick={() => { setView(v.key); setSearch(""); }}
              className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors"
              style={{
                background: active ? "#1D1D1F" : "#FFFFFF",
                color: active ? "#FFFFFF" : "#1D1D1F",
                border: "1px solid rgba(0,0,0,0.12)",
              }}
            >
              {v.label}
              <span
                className="min-w-5 px-1.5 py-0.5 rounded-full text-[11px] font-bold"
                style={{
                  background: urgent ? "#D97706" : active ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.06)",
                  color: urgent || active ? "#FFFFFF" : "#6E6E73",
                }}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {creating && (
        <ManualOrderForm
          onClose={() => setCreating(false)}
          onCreated={(id) => { setCreating(false); setOpen(id); setView("toship"); onRefresh(); }}
        />
      )}

      {/* Search + tools */}
      <div className="flex flex-wrap gap-3">
        {!creating && (
          <button
            onClick={() => setCreating(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-opacity hover:opacity-80"
            style={{ background: "#1D1D1F", color: "#FFFFFF" }}
          >
            <Plus className="w-4 h-4" />
            New order (WhatsApp / store)
          </button>
        )}
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search all orders by ID, name, or email…"
          className="flex-1 min-w-48 px-4 py-2.5 rounded-xl text-sm border focus:outline-none"
          style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
        />
        {!labelsLive && <TestLabelButton />}
        <button
          onClick={exportCSV}
          disabled={filtered.length === 0}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-opacity hover:opacity-70 disabled:opacity-30"
          style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState label={view === "toship" && !search.trim() ? "Nothing to ship right now" : "No orders found"} />
      ) : (
        <div className="rounded-2xl overflow-hidden" style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}>
          {filtered.map((order, idx) => {
            const baseSc = STATUS_CONFIG[order.status] ?? STATUS_CONFIG.pending;
            const sc = order.shipping_method === "pickup" && order.status === "delivered" ? { ...baseSc, label: "Picked up" } : baseSc;
            const Icon = sc.icon;
            const isOpen = open === order.id;
            const units = (order.items ?? []).reduce((n, i) => n + i.quantity, 0);
            return (
              <div key={order.id} style={{ borderTop: idx ? "1px solid rgba(0,0,0,0.06)" : "none" }}>
                {/* Summary row */}
                <button
                  onClick={() => setOpen(isOpen ? null : order.id)}
                  className="w-full grid grid-cols-[1fr_auto] sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_auto_auto_auto] items-center gap-x-4 gap-y-1 px-4 sm:px-5 py-3.5 text-left transition-colors hover:bg-black/[0.02]"
                  aria-expanded={isOpen}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-sm truncate" style={{ color: "#1D1D1F" }}>{order.id}</span>
                    {order.shipping_method === "overnight" && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0" style={{ background: "#FFF1E0", color: "#B45309" }}>
                        OVERNIGHT
                      </span>
                    )}
                    {order.shipping_method === "pickup" && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0" style={{ background: "rgba(124,58,237,0.10)", color: "#6D28D9" }}>
                        PICKUP
                      </span>
                    )}
                    {order.channel === "manual" && order.payment_status !== "paid" && order.status !== "cancelled" && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0" style={{ background: "rgba(192,57,43,0.08)", color: "#C0392B" }}>
                        NOT PAID
                      </span>
                    )}
                  </span>
                  <span className="hidden sm:block min-w-0 text-sm truncate" style={{ color: "#1D1D1F" }}>
                    {order.name}
                    <span className="ml-2 text-xs" style={{ color: "#9E9EA8" }}>{units} {units === 1 ? "item" : "items"}</span>
                  </span>
                  <span
                    className="hidden sm:flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold justify-self-start"
                    style={{ background: sc.bg, color: sc.color }}
                  >
                    <Icon className="w-3 h-3" />
                    {sc.label}
                  </span>
                  <span className="hidden sm:block text-xs text-right w-24" style={{ color: "#9E9EA8" }}>{fmt(order.created_at)}</span>
                  <span className="flex items-center gap-2 justify-self-end">
                    <span className="font-bold text-sm" style={{ color: order.status === "cancelled" ? "#9E9EA8" : "#1B7A45" }}>
                      ${order.total.toFixed(2)}
                    </span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} style={{ color: "#9E9EA8" }} />
                  </span>
                  {/* Mobile second line */}
                  <span className="sm:hidden col-span-2 flex items-center gap-2 text-xs" style={{ color: "#6E6E73" }}>
                    <span className="px-2 py-0.5 rounded-full font-semibold" style={{ background: sc.bg, color: sc.color }}>{sc.label}</span>
                    <span className="truncate">{order.name}</span>
                    <span className="ml-auto shrink-0">{fmt(order.created_at)}</span>
                  </span>
                </button>

                {/* Detail */}
                {isOpen && (
                  <div className="px-4 sm:px-5 pb-5 pt-1" style={{ background: "rgba(0,0,0,0.015)" }}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm mb-0.5" style={{ color: "#1D1D1F" }}>{order.name}</p>
                        <p className="text-xs mb-0.5" style={{ color: "#6E6E73" }}>{order.email}</p>
                        {(order.company || order.research_field) && (
                          <p className="text-xs mb-0.5" style={{ color: "#6E6E73" }}>
                            {[order.company, order.research_field].filter(Boolean).join(" · ")}
                          </p>
                        )}
                        {order.phone && (
                          <p className="text-xs mb-0.5 flex items-center gap-2" style={{ color: "#6E6E73" }}>
                            {order.phone}
                            {order.sms_opt_in && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold" style={{ background: "rgba(27,122,69,0.10)", color: "#1B7A45" }}>
                                SMS OK
                              </span>
                            )}
                          </p>
                        )}
                        <p className="text-xs mb-0.5" style={{ color: "#1D1D1F" }}>
                          <span style={{ color: "#9E9EA8" }}>{order.shipping_method === "pickup" ? "Delivery: " : "Ship to: "}</span>{order.address}
                        </p>
                        {order.payment_method && (
                          <p className="text-xs mb-0.5" style={{ color: "#1D1D1F" }}>
                            <span style={{ color: "#9E9EA8" }}>Payment: </span>
                            {PAYMENT_LABELS[order.payment_method] ?? order.payment_method} · {order.payment_status === "paid" ? "Paid" : "Not paid yet"}
                          </p>
                        )}
                        {order.notes && (
                          <p className="text-xs mb-0.5" style={{ color: "#1D1D1F" }}>
                            <span style={{ color: "#9E9EA8" }}>Notes: </span>{order.notes}
                          </p>
                        )}
                        <div className="mb-3" />
                        <div className="space-y-1 max-w-xl">
                          {(order.items ?? []).map((item, j) => (
                            <div key={j} className="flex items-center gap-2 text-xs" style={{ color: "#6E6E73" }}>
                              <FlaskConical className="w-3 h-3 shrink-0" style={{ color: "#6B7A8D" }} />
                              {item.name}{item.concentration ? ` ${item.concentration}` : ""} ×{item.quantity}
                              <span className="ml-auto" style={{ color: "#1D1D1F" }}>
                                ${(item.price * item.quantity).toFixed(2)}
                              </span>
                            </div>
                          ))}
                          {Number(order.discount_amount) > 0 && (
                            <div className="flex items-center gap-2 text-xs" style={{ color: "#1B7A45" }}>
                              <Tag className="w-3 h-3 shrink-0" />
                              Discount{order.discount_code ? ` (${order.discount_code})` : ""}
                              <span className="ml-auto">−${Number(order.discount_amount).toFixed(2)}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <p className="text-xs" style={{ color: "#9E9EA8" }}>Status</p>
                        <div className="relative">
                          <select
                            value={order.status}
                            onChange={(e) => onStatusChange(order.id, e.target.value)}
                            className="appearance-none pl-3 pr-7 py-1.5 rounded-lg text-xs font-medium border focus:outline-none"
                            style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>{STATUS_CONFIG[s]?.label ?? s}</option>
                            ))}
                          </select>
                          <ChevronDown className="w-3 h-3 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "#6E6E73" }} />
                        </div>
                        <button
                          onClick={() => printPackingList(order)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-opacity hover:opacity-70"
                          style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
                        >
                          <Printer className="w-3.5 h-3.5" /> Packing list
                        </button>
                        {order.channel === "manual" && order.payment_status !== "paid" && order.status !== "cancelled" && (
                          <button
                            onClick={() => markPaid(order.id)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-80"
                            style={{ background: "#1B7A45", color: "#FFFFFF" }}
                          >
                            <DollarSign className="w-3.5 h-3.5" /> Mark paid
                          </button>
                        )}
                        {order.shipping_method === "pickup" && order.status === "processing" && (
                          <button
                            onClick={() => onStatusChange(order.id, "delivered")}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-80"
                            style={{ background: "#1D1D1F", color: "#FFFFFF" }}
                          >
                            <Check className="w-3.5 h-3.5" /> Mark picked up
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Shipping: one-click label with a live Shippo key, otherwise enter the tracking number by hand. */}
                    {labelsLive && order.shipping_method !== "pickup" && order.payment_status === "paid" && order.status !== "cancelled" && (
                      <LabelPanel order={order} onCreated={onLabelCreated} />
                    )}
                    {order.shipping_method !== "pickup" && (order.status === "processing" || order.status === "shipped") && !order.label_url && (
                      <TrackingForm order={order} onSave={onSaveTracking} />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─── Manual order (WhatsApp / phone / in store) ─────────── */
/** Dollars off for a manual order: a percent of the products, or a fixed amount, never more than the products. */
function manualDiscount(goods: number, type: "percentage" | "fixed", value: number) {
  const raw = type === "percentage" ? (goods * Math.min(Math.max(value, 0), 100)) / 100 : Math.max(value, 0);
  return Math.round(Math.min(raw, goods) * 100) / 100;
}
interface CatalogRow { slug: string; name: string; concentration: string; price: number; stock_count?: number | null; visible?: boolean }
interface ManualLine { slug: string; quantity: number; price: string }
interface DiscountChoice { code: string; type: "percentage" | "fixed"; value: number; active?: boolean }

function ManualOrderForm({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const [catalog, setCatalog] = useState<CatalogRow[]>([]);
  const [lines, setLines] = useState<ManualLine[]>([]);
  const [pick, setPick] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [fulfillment, setFulfillment] = useState<"pickup" | "ship">("pickup");
  const [address, setAddress] = useState("");
  const [shipping, setShipping] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("transfer");
  const [paid, setPaid] = useState(true);
  const [notes, setNotes] = useState("");
  const [codes, setCodes] = useState<DiscountChoice[]>([]);
  const [discountPick, setDiscountPick] = useState(""); // "" none · "custom" · or a code
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/products")
      .then((r) => r.json())
      .then((d) => setCatalog(((d.products ?? []) as CatalogRow[]).filter((p) => p.visible !== false)))
      .catch(() => setError("Could not load products"));
    fetch("/api/admin/discount-codes")
      .then((r) => r.json())
      .then((d) => setCodes(((d.codes ?? []) as DiscountChoice[]).filter((c) => c.active !== false)))
      .catch(() => {});
  }, []);

  const find = (slug: string) => catalog.find((p) => p.slug === slug);
  const goods = lines.reduce((s, l) => s + (Number(l.price) || 0) * l.quantity, 0);
  const discount = discountPick ? manualDiscount(goods, discountType, Number(discountValue) || 0) : 0;
  const total = goods - discount + (fulfillment === "ship" ? Number(shipping) || 0 : 0);

  function pickDiscount(v: string) {
    setDiscountPick(v);
    const c = codes.find((x) => x.code === v);
    if (c) { setDiscountType(c.type); setDiscountValue(String(c.value)); }
    else if (v === "custom") { setDiscountType("percentage"); setDiscountValue(""); }
  }

  function addLine(slug: string) {
    const p = find(slug);
    if (!p) return;
    setLines((prev) =>
      prev.some((l) => l.slug === slug)
        ? prev.map((l) => (l.slug === slug ? { ...l, quantity: l.quantity + 1 } : l))
        : [...prev, { slug, quantity: 1, price: String(p.price) }],
    );
    setPick("");
  }

  async function submit() {
    setError("");
    if (!name.trim()) return setError("Customer name is required");
    if (lines.length === 0) return setError("Add at least one product");
    if (fulfillment === "ship" && !address.trim()) return setError("Shipping address is required");
    setSaving(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name, phone, email, fulfillment, address, shipping, paid, notes,
          discount: discountPick && Number(discountValue) > 0
            ? { type: discountType, value: Number(discountValue), code: discountPick === "custom" ? "" : discountPick }
            : null,
          payment_method: paymentMethod,
          items: lines.map((l) => ({ slug: l.slug, quantity: l.quantity, price: Number(l.price) })),
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not create the order");
      onCreated(d.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the order");
    } finally {
      setSaving(false);
    }
  }

  const input = "w-full px-3 py-2 rounded-lg text-sm border focus:outline-none";
  const inputStyle = { background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" };
  const label = "text-xs mb-1 font-medium block";

  return (
    <div className="rounded-2xl p-4 sm:p-5 space-y-4" style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.10)" }}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-base" style={{ color: "#1D1D1F" }}>New order (WhatsApp / store)</h2>
          <p className="text-xs" style={{ color: "#6E6E73" }}>For sales made outside the website. Units leave stock when you save. No email is sent to the customer.</p>
        </div>
        <button onClick={onClose} className="text-sm px-3 py-1.5 rounded-lg hover:opacity-70" style={{ border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}>Cancel</button>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        <div>
          <span className={label} style={{ color: "#6E6E73" }}>Customer name *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className={input} style={inputStyle} />
        </div>
        <div>
          <span className={label} style={{ color: "#6E6E73" }}>Phone / WhatsApp</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className={input} style={inputStyle} />
        </div>
        <div>
          <span className={label} style={{ color: "#6E6E73" }}>Email (optional)</span>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className={input} style={inputStyle} />
        </div>
      </div>

      <div>
        <span className={label} style={{ color: "#6E6E73" }}>Products *</span>
        <select value={pick} onChange={(e) => addLine(e.target.value)} className={input} style={inputStyle}>
          <option value="">+ Add a product…</option>
          {catalog.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name} {p.concentration} — ${Number(p.price).toFixed(2)}{p.stock_count != null ? ` · ${p.stock_count} in stock` : ""}
            </option>
          ))}
        </select>
        {lines.length > 0 && (
          <div className="mt-2 space-y-2">
            {lines.map((l) => {
              const p = find(l.slug);
              return (
                <div key={l.slug} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="flex-1 min-w-40" style={{ color: "#1D1D1F" }}>{p?.name} {p?.concentration}</span>
                  <label className="flex items-center gap-1 text-xs" style={{ color: "#6E6E73" }}>
                    Qty
                    <input
                      type="number" min={1} value={l.quantity}
                      onChange={(e) => setLines((prev) => prev.map((x) => (x.slug === l.slug ? { ...x, quantity: Math.max(1, Math.floor(Number(e.target.value)) || 1) } : x)))}
                      className="w-16 px-2 py-1.5 rounded-lg text-sm border" style={inputStyle}
                    />
                  </label>
                  <label className="flex items-center gap-1 text-xs" style={{ color: "#6E6E73" }}>
                    Unit $
                    <input
                      type="number" min={0} step="0.01" value={l.price}
                      onChange={(e) => setLines((prev) => prev.map((x) => (x.slug === l.slug ? { ...x, price: e.target.value } : x)))}
                      className="w-24 px-2 py-1.5 rounded-lg text-sm border" style={inputStyle}
                    />
                  </label>
                  <button onClick={() => setLines((prev) => prev.filter((x) => x.slug !== l.slug))} aria-label="Remove" className="p-1.5 rounded-lg hover:opacity-70">
                    <Trash2 className="w-4 h-4" style={{ color: "#C0392B" }} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        <div>
          <span className={label} style={{ color: "#6E6E73" }}>Delivery</span>
          <select value={fulfillment} onChange={(e) => setFulfillment(e.target.value as "pickup" | "ship")} className={input} style={inputStyle}>
            <option value="pickup">In-store pickup</option>
            <option value="ship">Ship to customer</option>
          </select>
        </div>
        <div>
          <span className={label} style={{ color: "#6E6E73" }}>Payment method</span>
          <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={input} style={inputStyle}>
            {Object.entries(PAYMENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm sm:mt-6" style={{ color: "#1D1D1F" }}>
          <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
          Already paid
        </label>
      </div>

      {fulfillment === "ship" && (
        <div className="grid sm:grid-cols-[1fr_140px] gap-3">
          <div>
            <span className={label} style={{ color: "#6E6E73" }}>Shipping address *</span>
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, city, state ZIP" className={`${input} placeholder:text-[#B5B5BA]`} style={inputStyle} />
          </div>
          <div>
            <span className={label} style={{ color: "#6E6E73" }}>Shipping $</span>
            <input type="number" min={0} step="0.01" value={shipping} onChange={(e) => setShipping(e.target.value)} className={input} style={inputStyle} />
          </div>
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-3">
        <div>
          <span className={label} style={{ color: "#6E6E73" }}>Discount</span>
          <select value={discountPick} onChange={(e) => pickDiscount(e.target.value)} className={input} style={inputStyle}>
            <option value="">No discount</option>
            {codes.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.type === "percentage" ? `${Number(c.value)}%` : `$${Number(c.value).toFixed(2)}`} off
              </option>
            ))}
            <option value="custom">Custom discount…</option>
          </select>
        </div>
        {discountPick && (
          <>
            <div>
              <span className={label} style={{ color: "#6E6E73" }}>Type</span>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as "percentage" | "fixed")}
                disabled={discountPick !== "custom"}
                className={`${input} disabled:opacity-60`}
                style={inputStyle}
              >
                <option value="percentage">Percent (%)</option>
                <option value="fixed">Amount ($)</option>
              </select>
            </div>
            <div>
              <span className={label} style={{ color: "#6E6E73" }}>{discountType === "percentage" ? "Percent off" : "Dollars off"}</span>
              <input
                type="number" min={0} step="0.01" value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                readOnly={discountPick !== "custom"}
                className={`${input} read-only:opacity-60`}
                style={inputStyle}
              />
            </div>
          </>
        )}
      </div>

      <div>
        <span className={label} style={{ color: "#6E6E73" }}>Notes (optional, prints on the packing list)</span>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} className={input} style={inputStyle} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-sm" style={{ color: "#1D1D1F" }}>
          {discount > 0 && (
            <span className="mr-3" style={{ color: "#1B7A45" }}>
              Discount: −${discount.toFixed(2)}
            </span>
          )}
          Total: <strong>${total.toFixed(2)}</strong>
        </p>
        <div className="flex items-center gap-3">
          {error && <span className="text-xs" style={{ color: "#C0392B" }}>{error}</span>}
          <button
            onClick={submit}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-40"
            style={{ background: "#1D1D1F", color: "#FFFFFF" }}
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Create order
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Newsletter Tab ─────────────────────────────────────── */
function NewsletterTab({ subscribers }: { subscribers: Subscriber[] }) {
  const [search, setSearch] = useState("");
  const filtered = subscribers.filter((s) => !search || s.email.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-4">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search emails…"
        className="w-full max-w-sm px-4 py-2.5 rounded-xl text-sm border focus:outline-none"
        style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
      />
      <div className="rounded-2xl overflow-hidden" style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}>
        {filtered.length === 0 ? (
          <EmptyState label="No subscribers found" />
        ) : (
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
                <th className="text-left px-5 py-3 text-xs font-semibold" style={{ color: "#6E6E73" }}>Email</th>
                <th className="text-right px-5 py-3 text-xs font-semibold" style={{ color: "#6E6E73" }}>Subscribed</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, i) => (
                <tr
                  key={s.email}
                  style={{ borderBottom: i < filtered.length - 1 ? "1px solid rgba(0,0,0,0.05)" : "none" }}
                >
                  <td className="px-5 py-3 text-sm" style={{ color: "#1D1D1F" }}>{s.email}</td>
                  <td className="px-5 py-3 text-xs text-right" style={{ color: "#9E9EA8" }}>{fmt(s.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

/* ─── Waitlist Tab ─────────────────────────────────────────── */
function WaitlistTab({ entries }: { entries: WaitlistEntry[] }) {
  const [sending, setSending] = useState<string | null>(null);
  const [sent, setSent] = useState<Record<string, number>>({});

  if (entries.length === 0) return <EmptyState label="No waitlist entries yet" />;

  const byProduct = entries.reduce<Record<string, WaitlistEntry[]>>((acc, e) => {
    (acc[e.product_name] ??= []).push(e);
    return acc;
  }, {});

  async function notifyProduct(product: string) {
    setSending(product);
    try {
      const res = await fetch("/api/admin/waitlist/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_name: product }),
      });
      const data = await res.json();
      setSent((prev) => ({ ...prev, [product]: data.sent ?? 0 }));
    } finally {
      setSending(null);
    }
  }

  return (
    <div className="space-y-4">
      {Object.entries(byProduct).map(([product, list]) => (
        <div
          key={product}
          className="rounded-2xl overflow-hidden"
          style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
        >
          <div
            className="px-5 py-3 flex items-center justify-between gap-3"
            style={{ borderBottom: "1px solid rgba(0,0,0,0.06)" }}
          >
            <p className="font-bold text-sm" style={{ color: "#1D1D1F" }}>{product}</p>
            <div className="flex items-center gap-3">
              <span
                className="text-xs font-semibold px-2.5 py-0.5 rounded-full"
                style={{ background: "rgba(10,132,255,0.08)", color: "#0A84FF" }}
              >
                {list.length} waiting
              </span>
              {sent[product] != null ? (
                <span
                  className="flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full"
                  style={{ background: "rgba(27,122,69,0.10)", color: "#1B7A45" }}
                >
                  <Check className="w-3 h-3" />
                  {sent[product]} notified
                </span>
              ) : (
                <button
                  onClick={() => notifyProduct(product)}
                  disabled={sending === product}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-opacity hover:opacity-75 disabled:opacity-40"
                  style={{ background: "rgba(10,132,255,0.10)", color: "#0A84FF" }}
                >
                  <Bell className="w-3 h-3" />
                  {sending === product ? "Sending…" : "Notify all"}
                </button>
              )}
            </div>
          </div>
          <div className="divide-y" style={{ borderColor: "rgba(0,0,0,0.05)" }}>
            {list.map((e) => (
              <div key={e.email} className="px-5 py-2.5 flex items-center justify-between">
                <span className="text-sm" style={{ color: "#1D1D1F" }}>{e.email}</span>
                <span className="text-xs" style={{ color: "#9E9EA8" }}>{fmt(e.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ─── Discount Codes Tab ─────────────────────────────────── */
interface DiscountCode {
  id: number;
  code: string;
  type: "percentage" | "fixed";
  value: number;
  min_order: number;
  max_uses: number | null;
  used_count: number;
  expires_at: string | null;
  active: boolean;
  created_at: string;
}

const EMPTY_FORM: { code: string; type: "percentage" | "fixed"; value: string; min_order: string; max_uses: string; expires_at: string } = { code: "", type: "percentage", value: "", min_order: "", max_uses: "", expires_at: "" };

function DiscountCodesTab() {
  const [codes, setCodes] = useState<DiscountCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/discount-codes");
    const data = await res.json();
    setCodes(data.codes ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.code || !form.value) return;
    setSaving(true);
    await fetch("/api/admin/discount-codes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: form.code,
        type: form.type,
        value: parseFloat(form.value),
        min_order: form.min_order ? parseFloat(form.min_order) : 0,
        max_uses: form.max_uses ? parseInt(form.max_uses) : null,
        expires_at: form.expires_at || null,
      }),
    });
    setSaving(false);
    setForm(EMPTY_FORM);
    setShowForm(false);
    load();
  }

  async function toggleActive(id: number, active: boolean) {
    setToggling(id);
    await fetch(`/api/admin/discount-codes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !active }),
    });
    setCodes((prev) => prev.map((c) => (c.id === id ? { ...c, active: !active } : c)));
    setToggling(null);
  }

  async function handleDelete(id: number) {
    if (!confirm("Delete this discount code?")) return;
    setDeleting(id);
    await fetch(`/api/admin/discount-codes/${id}`, { method: "DELETE" });
    setCodes((prev) => prev.filter((c) => c.id !== id));
    setDeleting(null);
  }

  if (loading) return <EmptyState label="Loading…" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium" style={{ color: "#6E6E73" }}>{codes.length} discount code{codes.length !== 1 ? "s" : ""}</p>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-opacity hover:opacity-75"
          style={{ background: "#1D1D1F", color: "#FFFFFF" }}
        >
          <Plus className="w-4 h-4" />
          New code
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="p-5 rounded-2xl space-y-4"
          style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
        >
          <p className="font-semibold text-sm" style={{ color: "#1D1D1F" }}>Create discount code</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs mb-1 font-medium" style={{ color: "#6E6E73" }}>Code</label>
              <input
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="SUMMER20"
                className="w-full px-3 py-2 rounded-xl text-sm border focus:outline-none font-mono"
                style={{ background: "#F6F6F8", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
              />
            </div>
            <div>
              <label className="block text-xs mb-1 font-medium" style={{ color: "#6E6E73" }}>Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as "percentage" | "fixed" })}
                className="w-full px-3 py-2 rounded-xl text-sm border focus:outline-none"
                style={{ background: "#F6F6F8", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed ($)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs mb-1 font-medium" style={{ color: "#6E6E73" }}>
                {form.type === "percentage" ? "Discount %" : "Discount $"}
              </label>
              <input
                required
                type="number"
                min="0"
                max={form.type === "percentage" ? "100" : undefined}
                step="0.01"
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                placeholder={form.type === "percentage" ? "20" : "15.00"}
                className="w-full px-3 py-2 rounded-xl text-sm border focus:outline-none"
                style={{ background: "#F6F6F8", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
              />
            </div>
            <div>
              <label className="block text-xs mb-1 font-medium" style={{ color: "#6E6E73" }}>Min order ($)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.min_order}
                onChange={(e) => setForm({ ...form, min_order: e.target.value })}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl text-sm border focus:outline-none"
                style={{ background: "#F6F6F8", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
              />
            </div>
            <div>
              <label className="block text-xs mb-1 font-medium" style={{ color: "#6E6E73" }}>Max uses (leave blank = unlimited)</label>
              <input
                type="number"
                min="1"
                value={form.max_uses}
                onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
                placeholder="∞"
                className="w-full px-3 py-2 rounded-xl text-sm border focus:outline-none"
                style={{ background: "#F6F6F8", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
              />
            </div>
            <div>
              <label className="block text-xs mb-1 font-medium" style={{ color: "#6E6E73" }}>Expires (leave blank = never)</label>
              <input
                type="date"
                value={form.expires_at}
                onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm border focus:outline-none"
                style={{ background: "#F6F6F8", border: "1px solid rgba(0,0,0,0.12)", color: "#1D1D1F" }}
              />
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-sm font-semibold transition-opacity hover:opacity-75 disabled:opacity-40"
              style={{ background: "#1D1D1F", color: "#FFFFFF" }}
            >
              {saving ? "Creating…" : "Create code"}
            </button>
            <button
              type="button"
              onClick={() => { setShowForm(false); setForm(EMPTY_FORM); }}
              className="px-5 py-2 rounded-xl text-sm font-medium transition-opacity hover:opacity-75"
              style={{ background: "#F6F6F8", border: "1px solid rgba(0,0,0,0.10)", color: "#6E6E73" }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {codes.length === 0 ? (
        <div
          className="py-16 text-center rounded-2xl"
          style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
        >
          <Tag className="w-8 h-8 mx-auto mb-3" style={{ color: "#D1D1D6" }} />
          <p className="text-sm" style={{ color: "#9E9EA8" }}>No discount codes yet</p>
        </div>
      ) : (
        <div
          className="rounded-2xl overflow-hidden"
          style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
        >
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
                {["Code", "Discount", "Min order", "Uses", "Expires", "Status", ""].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold" style={{ color: "#6E6E73" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {codes.map((c, i) => (
                <tr
                  key={c.id}
                  style={{
                    borderBottom: i < codes.length - 1 ? "1px solid rgba(0,0,0,0.05)" : "none",
                    opacity: c.active ? 1 : 0.5,
                  }}
                >
                  <td className="px-4 py-3">
                    <span className="font-mono font-bold text-sm" style={{ color: "#1D1D1F" }}>{c.code}</span>
                  </td>
                  <td className="px-4 py-3 text-sm" style={{ color: "#1B7A45" }}>
                    {c.type === "percentage" ? `${c.value}%` : `$${c.value.toFixed(2)}`}
                  </td>
                  <td className="px-4 py-3 text-sm" style={{ color: "#6E6E73" }}>
                    {c.min_order > 0 ? `$${c.min_order.toFixed(2)}` : "—"}
                  </td>
                  <td className="px-4 py-3 text-sm" style={{ color: "#6E6E73" }}>
                    {c.used_count}{c.max_uses ? ` / ${c.max_uses}` : ""}
                  </td>
                  <td className="px-4 py-3 text-xs" style={{ color: "#9E9EA8" }}>
                    {c.expires_at ? fmt(c.expires_at) : "Never"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className="px-2 py-0.5 rounded-full text-xs font-semibold"
                      style={{
                        background: c.active ? "rgba(27,122,69,0.08)" : "rgba(0,0,0,0.06)",
                        color: c.active ? "#1B7A45" : "#9E9EA8",
                      }}
                    >
                      {c.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      <button
                        onClick={() => toggleActive(c.id, c.active)}
                        disabled={toggling === c.id}
                        className="p-1.5 rounded-lg transition-opacity hover:opacity-75 disabled:opacity-40"
                        title={c.active ? "Deactivate" : "Activate"}
                        style={{ color: c.active ? "#9A6400" : "#1B7A45" }}
                      >
                        {c.active
                          ? <ToggleRight className="w-4 h-4" />
                          : <ToggleLeft className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => handleDelete(c.id)}
                        disabled={deleting === c.id}
                        className="p-1.5 rounded-lg transition-opacity hover:opacity-75 disabled:opacity-40"
                        title="Delete"
                        style={{ color: "#C0392B" }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div
      className="py-16 text-center rounded-2xl"
      style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
    >
      <BarChart2 className="w-8 h-8 mx-auto mb-3" style={{ color: "#D1D1D6" }} />
      <p className="text-sm" style={{ color: "#9E9EA8" }}>{label}</p>
    </div>
  );
}

/* ─── QuickBooks Tab ─────────────────────────────────────── */
function QuickBooksTab() {
  const [status, setStatus] = useState<{
    connected: boolean;
    realm_id?: string;
    expires_at?: string;
    token_expired?: boolean;
  } | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<{ updated: number; errors: string[] } | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  useEffect(() => {
    fetch("/api/quickbooks/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus({ connected: false }))
      .finally(() => setLoadingStatus(false));
  }, []);

  async function handleSyncInventory() {
    setSyncing(true);
    setSyncResult(null);
    try {
      const res = await fetch("/api/quickbooks/sync-inventory", { method: "POST" });
      const data = await res.json();
      setSyncResult(data);
    } finally {
      setSyncing(false);
    }
  }

  async function handleDisconnect() {
    if (!confirm("Disconnect QuickBooks? Already-synced orders will not be deleted.")) return;
    setDisconnecting(true);
    await fetch("/api/quickbooks/disconnect", { method: "POST" });
    setStatus({ connected: false });
    setDisconnecting(false);
  }

  if (loadingStatus) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: "#9E9EA8" }} />
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-5">
      {/* Connection card */}
      <div
        className="p-6 rounded-2xl"
        style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 className="font-bold text-lg" style={{ color: "#1D1D1F" }}>QuickBooks Online</h2>
            <p className="text-sm mt-0.5" style={{ color: "#6E6E73" }}>
              Automatic sync of orders, customers, and inventory
            </p>
          </div>
          {status?.connected ? (
            <span
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shrink-0"
              style={{ background: "rgba(27,122,69,0.08)", color: "#1B7A45" }}
            >
              <CheckCircle2 className="w-3 h-3" />
              Connected
            </span>
          ) : (
            <span
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shrink-0"
              style={{ background: "rgba(110,110,115,0.10)", color: "#6E6E73" }}
            >
              <Link2Off className="w-3 h-3" />
              Disconnected
            </span>
          )}
        </div>

        {status?.connected ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-xl" style={{ background: "#F6F6F8" }}>
                <p className="text-xs font-medium mb-0.5" style={{ color: "#9E9EA8" }}>Company ID</p>
                <p className="font-mono text-xs" style={{ color: "#1D1D1F" }}>{status.realm_id}</p>
              </div>
              <div className="p-3 rounded-xl" style={{ background: "#F6F6F8" }}>
                <p className="text-xs font-medium mb-0.5" style={{ color: "#9E9EA8" }}>Token expira</p>
                <p className="text-xs" style={{ color: status.token_expired ? "#C0392B" : "#1D1D1F" }}>
                  {status.expires_at
                    ? new Date(status.expires_at).toLocaleString("es", { dateStyle: "short", timeStyle: "short" })
                    : "—"}
                  {status.token_expired && " (expirado)"}
                </p>
              </div>
            </div>
            <button
              onClick={handleDisconnect}
              disabled={disconnecting}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-opacity hover:opacity-70 disabled:opacity-40"
              style={{ border: "1px solid rgba(192,57,43,0.3)", color: "#C0392B", background: "rgba(192,57,43,0.04)" }}
            >
              {disconnecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2Off className="w-3.5 h-3.5" />}
              Disconnect QuickBooks
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              className="p-4 rounded-xl text-sm"
              style={{ background: "rgba(10,132,255,0.04)", border: "1px solid rgba(10,132,255,0.12)" }}
            >
              <p className="font-semibold mb-2" style={{ color: "#1D1D1F" }}>Antes de conectar:</p>
              <ol className="space-y-1.5 list-decimal list-inside" style={{ color: "#6E6E73" }}>
                <li>Ve a <strong>developer.intuit.com</strong> y crea una app</li>
                <li>Agrega <code className="text-xs bg-black/05 px-1 rounded">https://www.aurogenbio.com/api/quickbooks/callback</code> como Redirect URI</li>
                <li>Copia el <strong>Client ID</strong> y <strong>Client Secret</strong></li>
                <li>Agrégalos como <code className="text-xs bg-black/05 px-1 rounded">QUICKBOOKS_CLIENT_ID</code> y <code className="text-xs bg-black/05 px-1 rounded">QUICKBOOKS_CLIENT_SECRET</code> en Vercel</li>
                <li>Vuelve aquí y haz clic en &quot;Conectar&quot;</li>
              </ol>
            </div>
            <a
              href="/api/quickbooks/connect"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-85"
              style={{ background: "#2CA01C" }}
            >
              <Link2 className="w-4 h-4" />
              Conectar QuickBooks
            </a>
          </div>
        )}
      </div>

      {/* Inventory sync card — only when connected */}
      {status?.connected && (
        <div
          className="p-6 rounded-2xl"
          style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
        >
          <h3 className="font-bold mb-1" style={{ color: "#1D1D1F" }}>Sincronizar inventario</h3>
          <p className="text-sm mb-4" style={{ color: "#6E6E73" }}>
            Importa las cantidades de stock desde los ítems de inventario de QuickBooks y actualiza los productos de la tienda.
          </p>
          <button
            onClick={handleSyncInventory}
            disabled={syncing}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-85 disabled:opacity-40"
            style={{ background: "#111111" }}
          >
            {syncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowDownToLine className="w-4 h-4" />}
            {syncing ? "Sincronizando…" : "Sincronizar inventario ahora"}
          </button>

          {syncResult && (
            <div
              className="mt-4 p-4 rounded-xl text-sm"
              style={{
                background: syncResult.errors.length ? "rgba(192,57,43,0.04)" : "rgba(27,122,69,0.06)",
                border: `1px solid ${syncResult.errors.length ? "rgba(192,57,43,0.2)" : "rgba(27,122,69,0.2)"}`,
              }}
            >
              <p className="font-semibold mb-1" style={{ color: "#1D1D1F" }}>
                {syncResult.updated} producto{syncResult.updated !== 1 ? "s" : ""} actualizado{syncResult.updated !== 1 ? "s" : ""}
              </p>
              {syncResult.errors.length > 0 && (
                <ul className="mt-2 space-y-1" style={{ color: "#C0392B" }}>
                  {syncResult.errors.map((e, i) => (
                    <li key={i} className="text-xs">{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* What syncs automatically */}
      <div
        className="p-6 rounded-2xl"
        style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
      >
        <h3 className="font-bold mb-3" style={{ color: "#1D1D1F" }}>What syncs automatically</h3>
        <div className="space-y-2.5">
          {[
            { label: "Paid orders", desc: "Each confirmed order creates a SalesReceipt in QuickBooks" },
            { label: "Customers", desc: "Customer is created or updated in QuickBooks by email" },
            { label: "Inventory", desc: "Manual — use the button above to pull stock from QuickBooks" },
          ].map((item) => (
            <div key={item.label} className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "#1B7A45" }} />
              <div>
                <p className="text-sm font-semibold" style={{ color: "#1D1D1F" }}>{item.label}</p>
                <p className="text-xs" style={{ color: "#6E6E73" }}>{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
