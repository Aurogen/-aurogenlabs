"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShoppingCart, Bell, FlaskConical, ChevronRight,
  Thermometer, Scale, Package, FileText, CheckCircle,
  ChevronDown, ChevronUp, Truck,
} from "lucide-react";
import type { Product } from "@/data/products";
import { useCart } from "@/context/CartContext";
import NotifyModal from "./NotifyModal";
import ProductCard from "./ProductCard";
import { useLanguage } from "@/context/LanguageContext";
import { categoryLabel, productLongDescription, purityLabel, sizeLabel, storageLabel } from "@/data/products-es";
import PromoHint from "@/components/PromoHint";
import { FREE_SHIPPING_MIN, FLAT_SHIPPING, OVERNIGHT_SHIPPING, DELIVERY_DAYS, SAME_DAY_CUTOFF } from "@/lib/shipping";
import { shipEta, fmtDay, pricePerMg } from "@/lib/ship-eta";

type Tab = "desc" | "specs" | "faq";

const FAQ_ITEMS = {
  en: [
    { q: "What solvent should I use for reconstitution?", a: "Use sterile bacteriostatic water (BAC water) for reconstitution. Add the solvent slowly along the vial wall to minimize foaming. Do not use regular sterile water as it does not preserve the peptide as long." },
    { q: "How should I store the reconstituted peptide?", a: "Follow the label: store vials cold (2–8 °C), protected from light, and do not freeze. Once reconstituted, keep refrigerated at 2–8 °C." },
    { q: "What does 'research use only' mean?", a: "Our peptides are sold exclusively for in-vitro laboratory and scientific research purposes. They are not intended for human consumption, are not drugs or supplements, and have not been evaluated by the FDA." },
    { q: "How do I calculate the concentration after reconstitution?", a: "Divide the peptide mass by the solvent volume. For example, 10 mg reconstituted in 2 mL of solvent yields a 5 mg/mL solution. Follow the handling procedures defined in your laboratory's own protocol." },
    { q: "Do you provide a Certificate of Analysis (COA)?", a: "Yes. Every batch has a third-party COA verifiable via batch number. Access it from the Research Center or contact our team with your order number." },
  ],
  es: [
    { q: "¿Qué solvente debo usar para la reconstitución?", a: "Usa agua bacteriostática estéril (agua BAC) para la reconstitución. Agrega el solvente lentamente por la pared del vial para minimizar la espuma. No uses agua estéril común, ya que no conserva el péptido por tanto tiempo." },
    { q: "¿Cómo debo guardar el péptido reconstituido?", a: "Sigue la etiqueta: guarda los viales en frío (2–8 °C), protegidos de la luz, y no los congeles. Una vez reconstituido, mantenlo refrigerado a 2–8 °C." },
    { q: "¿Qué significa «solo para uso en investigación»?", a: "Nuestros péptidos se venden exclusivamente para fines de investigación científica y de laboratorio in vitro. No están destinados al consumo humano, no son medicamentos ni suplementos y no han sido evaluados por la FDA." },
    { q: "¿Cómo calculo la concentración después de la reconstitución?", a: "Divide la masa del péptido entre el volumen de solvente. Por ejemplo, 10 mg reconstituidos en 2 mL de solvente dan una solución de 5 mg/mL. Sigue los procedimientos de manejo definidos en el protocolo de tu propio laboratorio." },
    { q: "¿Ofrecen un Certificado de Análisis (COA)?", a: "Sí. Cada lote tiene un COA de un laboratorio externo, verificable con el número de lote. Consúltalo en el Centro de Investigación o contacta a nuestro equipo con tu número de pedido." },
  ],
};

interface Props {
  product: Product;
  related: Product[];
  /** All doses of this compound, smallest first (just this product when there is one dose). */
  variants?: Product[];
}

export default function ProductDetail({ product, related, variants = [] }: Props) {
  const { addItem } = useCart();
  const { lang, t } = useLanguage();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [showNotify, setShowNotify] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("desc");
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [openInfo, setOpenInfo] = useState<string | null>(null);
  // Clock for the same-day countdown; set after mount so server and browser render the same HTML.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 30_000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, []);
  const eta = now ? shipEta(now) : null;

  const buyRef = useRef<HTMLDivElement>(null);
  const [showStickyBuy, setShowStickyBuy] = useState(false);

  useEffect(() => {
    const el = buyRef.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      setShowStickyBuy(el.getBoundingClientRect().bottom < 0);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  // Keep the Crisp chat bubble from covering the sticky buy button on mobile.
  useEffect(() => {
    const crisp = (window as unknown as { $crisp?: unknown[] }).$crisp;
    if (!crisp || !window.matchMedia("(max-width: 1023px)").matches) return;
    crisp.push(["do", showStickyBuy ? "chat:hide" : "chat:show"]);
  }, [showStickyBuy]);

  function handleAdd() {
    for (let i = 0; i < qty; i++) addItem(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  }

  const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "desc", label: t("Description", "Descripción"), icon: FileText },
    { id: "specs", label: t("Specifications", "Especificaciones"), icon: Scale },
    { id: "faq", label: t("FAQ", "Preguntas frecuentes"), icon: ChevronDown },
  ];

  return (
    <div className="min-h-screen" style={{ background: "#F5F4F0", color: "#1D1D1F" }}>
      <div className="max-w-7xl mx-auto px-4 pt-6 pb-28 lg:py-10">
        {/* Breadcrumb */}
        <nav className="flex items-center justify-center lg:justify-start gap-2 text-sm mb-6 lg:mb-8" style={{ color: "#9E9EA8" }}>
          <Link href="/" className="transition-opacity hover:opacity-70" style={{ color: "#6E6E73" }}>{t("Home", "Inicio")}</Link>
          <ChevronRight className="w-3 h-3" />
          <Link href="/shop" className="transition-opacity hover:opacity-70" style={{ color: "#6E6E73" }}>{t("Shop", "Tienda")}</Link>
          <ChevronRight className="w-3 h-3" />
          <span style={{ color: "#1D1D1F" }}>{product.name}</span>
        </nav>

        {/* Main grid */}
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 mb-12 lg:mb-16">
          {/* Left: Vial + badges */}
          <div>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="rounded-2xl flex items-center justify-center relative overflow-hidden aspect-square"
              style={{ background: "#F2F1ED" }}
            >
              {product.image ? (
                <Image
                  src={product.image}
                  alt={product.name}
                  fill
                  sizes="(max-width: 1023px) 100vw, 600px"
                  quality={90}
                  preload
                  className="object-cover"
                />
              ) : (
                <ProductDetailVial />
              )}
              {!product.inStock && (
                <div
                  className="absolute top-4 right-4 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{ background: "rgba(220,38,38,0.08)", color: "#DC2626", border: "1px solid rgba(220,38,38,0.18)" }}
                >
                  {t("Out of Stock", "Agotado")}
                </div>
              )}
            </motion.div>

            {/* Trust badges */}
            <div className="grid grid-cols-3 gap-3 mt-4">
              {[
                { label: t("Third-Party Tested", "Analizado por terceros"), icon: CheckCircle },
                { label: t(product.purity + " Purity", "Pureza " + purityLabel(product.purity, lang)), icon: FlaskConical },
                { label: t("COA Verified", "COA verificado"), icon: FileText },
              ].map(({ label, icon: Icon }) => (
                <div
                  key={label}
                  className="flex flex-col items-center gap-1.5 p-3 rounded-xl text-center"
                  style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
                >
                  <Icon className="w-4 h-4" style={{ color: "#6B7A8D" }} />
                  <span className="text-[11px] leading-tight" style={{ color: "#6E6E73" }}>{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Info + CTA */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-center lg:text-left"
          >
            {/* Category tags */}
            <div className="flex flex-wrap justify-center lg:justify-start gap-2 mb-4">
              {product.goals.map((g) => (
                <Link
                  key={g}
                  href={`/shop?category=${encodeURIComponent(g)}`}
                  className="px-3 py-1 rounded text-xs font-medium tracking-wide transition-opacity hover:opacity-80"
                  style={{ background: "rgba(22,38,74,0.06)", color: "#16264A", border: "1px solid rgba(22,38,74,0.15)" }}
                >
                  {categoryLabel(g, lang)}
                </Link>
              ))}
            </div>

            <h1
              className="text-4xl lg:text-5xl font-medium mb-1"
              style={{ fontFamily: "var(--font-heading, sans-serif)", color: "#1D1D1F" }}
            >
              {product.name}
            </h1>
            <div className="mb-4" />

            {/* Size selector: each size is its own product page (price, stock and COA per size) */}
            {variants.length > 1 && (
              <div className="mb-5">
                <p className="text-[11px] tracking-wide font-medium mb-2" style={{ color: "#9E9EA8" }}>{t("SIZE", "TAMAÑO")}</p>
                <div className="flex flex-wrap justify-center lg:justify-start gap-2" role="radiogroup" aria-label={t("Size", "Tamaño")}>
                  {variants.map((v) => {
                    const active = v.slug === product.slug;
                    return (
                      <Link
                        key={v.slug}
                        href={`/product/${v.slug}`}
                        scroll={false}
                        replace
                        role="radio"
                        aria-checked={active}
                        className="min-w-[84px] px-3 py-2 rounded-xl text-sm font-medium flex flex-col items-center justify-center leading-tight transition-colors"
                        style={{
                          background: active ? "#1D1D1F" : "#FFFFFF",
                          color: active ? "#FFFFFF" : v.inStock ? "#1D1D1F" : "#9E9EA8",
                          border: `1px solid ${active ? "#1D1D1F" : "rgba(0,0,0,0.12)"}`,
                          textDecoration: v.inStock ? "none" : "line-through",
                        }}
                      >
                        <span>{v.concentration}</span>
                        <span className="text-xs mt-0.5" style={{ opacity: 0.85 }}>${v.price}</span>
                        {pricePerMg(v.price, v.concentration) && (
                          <span className="text-[10px] mt-0.5" style={{ opacity: 0.6 }}>{pricePerMg(v.price, v.concentration)}</span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Price */}
            <div className="flex items-baseline justify-center lg:justify-start gap-3 mb-5">
              <span
                className="font-medium text-4xl"
                style={{ fontFamily: "var(--font-heading, sans-serif)", color: "#1B7A45" }}
              >
                ${product.price}
              </span>
              {pricePerMg(product.price, product.concentration) && (
                <span className="text-sm" style={{ color: "#6E6E73" }}>{pricePerMg(product.price, product.concentration)}</span>
              )}
              {product.originalPrice && (
                <>
                  <span className="text-xl line-through" style={{ color: "#9E9EA8" }}>
                    ${product.originalPrice}
                  </span>
                  <span
                    className="px-2 py-0.5 rounded text-xs font-bold"
                    style={{ background: "rgba(27,122,69,0.08)", color: "#1B7A45", border: "1px solid rgba(27,122,69,0.18)" }}
                  >
                    {t("Save", "Ahorra")} ${(product.originalPrice - product.price).toFixed(2)}
                  </span>
                </>
              )}
            </div>

            {/* Quick specs */}
            <div className="grid grid-cols-2 gap-3 mb-5">
              {[
                { icon: Package, label: t("Size", "Tamaño"), value: `${product.concentration} · ${sizeLabel(product.size, lang)}` },
                { icon: FlaskConical, label: t("Purity", "Pureza"), value: purityLabel(product.purity, lang) },
                { icon: Thermometer, label: t("Storage", "Almacenamiento"), value: storageLabel(product.storage, lang) },
                { icon: Scale, label: t("Mol. Weight", "Peso mol."), value: product.molecularWeight || t("N/A", "N/D") },
              ].map(({ icon: Icon, label, value }) => (
                <div
                  key={label}
                  className="p-3 rounded-xl"
                  style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
                >
                  <div className="flex items-center justify-center lg:justify-start gap-1.5 mb-1">
                    <Icon className="w-3 h-3" style={{ color: "#6B7A8D" }} />
                    <span className="text-[10px] tracking-wide font-medium" style={{ color: "#9E9EA8" }}>
                      {label.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-sm font-medium" style={{ color: "#1D1D1F" }}>{value}</p>
                </div>
              ))}
            </div>

            {/* Research banner */}
            <div
              className="mb-5 p-3 rounded-xl"
              style={{ background: "rgba(22,38,74,0.04)", border: "1px solid rgba(22,38,74,0.15)" }}
            >
              <p className="text-xs flex items-center gap-2" style={{ color: "#16264A" }}>
                <span>⚠️</span>
                <span>{t("All products currently listed on this site are for research purposes only.", "Todos los productos que aparecen en este sitio son solo para fines de investigación.")}</span>
              </p>
            </div>

            {/* Qty + Add */}
            {product.inStock ? (
              <div ref={buyRef} className="flex gap-3 mb-3">
                <div
                  className="flex items-center rounded-xl"
                  style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.12)" }}
                >
                  <button
                    onClick={() => setQty(Math.max(1, qty - 1))}
                    aria-label={t("Decrease quantity", "Disminuir cantidad")}
                    className="w-11 h-12 transition-opacity hover:opacity-70"
                    style={{ color: "#6E6E73" }}
                  >
                    −
                  </button>
                  <span className="px-3 font-medium min-w-8 text-center" style={{ color: "#1D1D1F" }}>{qty}</span>
                  <button
                    onClick={() => setQty(qty + 1)}
                    aria-label={t("Increase quantity", "Aumentar cantidad")}
                    className="w-11 h-12 transition-opacity hover:opacity-70"
                    style={{ color: "#6E6E73" }}
                  >
                    +
                  </button>
                </div>
                <motion.button
                  onClick={handleAdd}
                  whileTap={{ scale: 0.97 }}
                  className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-full font-semibold text-white transition-all"
                  style={{
                    background: added ? "#1B7A45" : "#1D1D1F",
                    transition: "background 0.3s",
                  }}
                >
                  <ShoppingCart className="w-5 h-5" />
                  {added ? t("Added!", "¡Añadido!") : t("Add to Cart", "Añadir al carrito")}
                </motion.button>
              </div>
            ) : (
              <button
                onClick={() => setShowNotify(true)}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-full font-semibold mb-3 transition-opacity hover:opacity-80"
                style={{ border: "1px solid rgba(0,0,0,0.15)", color: "#1D1D1F", background: "#FFFFFF" }}
              >
                <Bell className="w-5 h-5" />
                {t("Notify Me When In Stock", "Avísame cuando vuelva a haber stock")}
              </button>
            )}

            {/* Shipping at a glance: same-day countdown and the estimated UPS Ground window. */}
            {product.inStock && (
              <div className="mb-4 p-4 rounded-xl text-left" style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}>
                {eta && (
                  <p className="text-sm font-medium mb-3 flex items-center gap-2" style={{ color: "#1D1D1F" }}>
                    <Truck className="w-4 h-4 shrink-0" style={{ color: "#16264A" }} />
                    {eta.minutesLeft != null
                      ? t(
                          `Order within the next ${Math.floor(eta.minutesLeft / 60)}h ${eta.minutesLeft % 60}m and it ships today.`,
                          `Ordena en las próximas ${Math.floor(eta.minutesLeft / 60)}h ${eta.minutesLeft % 60}m y sale hoy.`,
                        )
                      : t(`Order now and it ships ${fmtDay(eta.shipDate, "en")}.`, `Ordena ahora y sale el ${fmtDay(eta.shipDate, "es")}.`)}
                  </p>
                )}
                <ul className="space-y-2.5">
                  {[
                    [t(`Free shipping on orders of $${FREE_SHIPPING_MIN}+`, `Envío gratis en pedidos de $${FREE_SHIPPING_MIN} o más`),
                     t(`$${FLAT_SHIPPING} UPS Ground below that.`, `$${FLAT_SHIPPING} por UPS Ground por debajo de ese monto.`)],
                    [t(`${DELIVERY_DAYS.min}–${DELIVERY_DAYS.max} business day shipping`, `Envío en ${DELIVERY_DAYS.min}–${DELIVERY_DAYS.max} días hábiles`),
                     eta ? t(`Estimated arrival ${fmtDay(eta.arriveFrom, "en")} – ${fmtDay(eta.arriveTo, "en")}.`, `Llegada estimada: ${fmtDay(eta.arriveFrom, "es")} – ${fmtDay(eta.arriveTo, "es")}.`) : ""],
                    [t("Overnight available", "Envío overnight disponible"),
                     t(`UPS next business day, $${OVERNIGHT_SHIPPING}, chosen at checkout.`, `UPS al siguiente día hábil, $${OVERNIGHT_SHIPPING}, se elige en el checkout.`)],
                    [t("Ships from the USA", "Se envía desde EE. UU."),
                     t(`Orders before ${SAME_DAY_CUTOFF} ship the same business day.`, `Los pedidos antes de las ${SAME_DAY_CUTOFF} salen el mismo día hábil.`)],
                  ].map(([title, sub]) => (
                    <li key={title} className="flex gap-2.5">
                      <CheckCircle className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "#1B7A45" }} />
                      <div>
                        <p className="text-sm font-medium" style={{ color: "#1D1D1F" }}>{title}</p>
                        {sub && <p className="text-xs" style={{ color: "#6E6E73" }}>{sub}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mb-3"><PromoHint compact /></div>

            {product.coaUrl ? (
              <a
                href={product.coaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-full text-sm font-medium mb-6 transition-opacity hover:opacity-70"
                style={{ border: "1px solid rgba(0,0,0,0.10)", color: "#6E6E73", background: "#FFFFFF" }}
              >
                <FileText className="w-4 h-4" />
                {t("View Certificate of Analysis (COA)", "Ver Certificado de Análisis (COA)")}
              </a>
            ) : (
              <button
                disabled
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-full text-sm font-medium mb-6 opacity-40 cursor-not-allowed"
                style={{ border: "1px solid rgba(0,0,0,0.10)", color: "#6E6E73", background: "#FFFFFF" }}
              >
                <FileText className="w-4 h-4" />
                {t("COA Coming Soon", "COA disponible pronto")}
              </button>
            )}

            {/* Quick info under the buy box: collapsible description, shipping and storage. */}
            <div className="rounded-2xl overflow-hidden mb-6" style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}>
              {[
                {
                  id: "desc",
                  title: t("Description", "Descripción"),
                  body: <p>{productLongDescription(product, lang)}</p>,
                },
                {
                  id: "ship",
                  title: t("Shipping Information", "Información de envío"),
                  body: (
                    <ul className="space-y-1.5 list-disc pl-4">
                      <li>{t(`All orders ship by UPS from our US facility.`, `Todos los pedidos se envían por UPS desde nuestras instalaciones en EE. UU.`)}</li>
                      <li>{t(`Orders placed before ${SAME_DAY_CUTOFF} ship the same business day.`, `Los pedidos hechos antes de las ${SAME_DAY_CUTOFF} se envían el mismo día hábil.`)}</li>
                      <li>{t(`UPS Ground: ${DELIVERY_DAYS.min}–${DELIVERY_DAYS.max} business days, $${FLAT_SHIPPING}. Free on orders of $${FREE_SHIPPING_MIN} or more.`, `UPS Ground: ${DELIVERY_DAYS.min}–${DELIVERY_DAYS.max} días hábiles, $${FLAT_SHIPPING}. Gratis en pedidos de $${FREE_SHIPPING_MIN} o más.`)}</li>
                      <li>{t(`UPS Overnight: next business day, $${OVERNIGHT_SHIPPING}.`, `UPS Overnight: siguiente día hábil, $${OVERNIGHT_SHIPPING}.`)}</li>
                      <li>{t("You receive a tracking number by email when your order ships.", "Recibes el número de rastreo por correo cuando se envía tu pedido.")}</li>
                      <li>
                        <Link href="/shipping" className="underline">{t("Shipping & returns policy", "Política de envíos y devoluciones")}</Link>
                      </li>
                    </ul>
                  ),
                },
                {
                  id: "storage",
                  title: t("Storage", "Almacenamiento"),
                  body: (
                    <ul className="space-y-1.5 list-disc pl-4">
                      <li>{storageLabel(product.storage, lang)}</li>
                      <li>{t("Keep vials protected from light and moisture.", "Mantén los viales protegidos de la luz y la humedad.")}</li>
                      <li>{t("Once reconstituted, keep refrigerated at 2–8 °C and label with the preparation date.", "Una vez reconstituido, mantenlo refrigerado a 2–8 °C y rotúlalo con la fecha de preparación.")}</li>
                    </ul>
                  ),
                },
              ].map((item, i) => {
                const open = openInfo === item.id;
                return (
                  <div key={item.id} style={{ borderTop: i ? "1px solid rgba(0,0,0,0.08)" : "none" }}>
                    <button
                      onClick={() => setOpenInfo(open ? null : item.id)}
                      aria-expanded={open}
                      className="w-full flex items-center justify-between px-5 py-4 text-left text-sm font-medium"
                      style={{ color: "#1D1D1F" }}
                    >
                      {item.title}
                      <span className="text-lg leading-none" style={{ color: "#9E9EA8" }}>{open ? "−" : "+"}</span>
                    </button>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateRows: open ? "1fr" : "0fr",
                        transition: "grid-template-rows 250ms cubic-bezier(0.23, 1, 0.32, 1)",
                      }}
                    >
                      <div style={{ overflow: "hidden", minHeight: 0 }}>
                        <div className="px-5 pb-4 text-sm leading-relaxed text-left" style={{ color: "#6E6E73" }}>{item.body}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>

        {/* Tabs section */}
        <div className="mb-20">
          <div
            className="flex gap-1 mb-6 overflow-x-auto"
            style={{ borderBottom: "1px solid rgba(0,0,0,0.08)" }}
          >
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className="flex items-center gap-1.5 px-4 py-3 text-sm font-medium transition-all border-b-2 -mb-px whitespace-nowrap shrink-0"
                style={{
                  borderColor: activeTab === id ? "#6B7A8D" : "transparent",
                  color: activeTab === id ? "#6B7A8D" : "#6E6E73",
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="p-6 rounded-2xl"
              style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
            >
              {activeTab === "desc" && (
                <div>
                  <p className="leading-relaxed mb-4" style={{ color: "#1D1D1F" }}>{productLongDescription(product, lang)}</p>
                  <ul className="space-y-2 mb-5">
                    {[
                      t("Lyophilized for maximum stability", "Liofilizado para máxima estabilidad"),
                      t("Verified via HPLC and mass spectrometry", "Verificado mediante HPLC y espectrometría de masas"),
                      t("Batch-specific COA available", "COA específico del lote disponible"),
                      t("Ships with cold pack for temperature-sensitive compounds", "Se envía con gel refrigerante para compuestos sensibles a la temperatura"),
                    ].map((item) => (
                      <li key={item} className="flex items-center gap-2 text-sm" style={{ color: "#6E6E73" }}>
                        <CheckCircle className="w-4 h-4 shrink-0" style={{ color: "#1B7A45" }} />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <div
                    className="p-4 rounded-xl"
                    style={{ background: "rgba(22,38,74,0.04)", border: "1px solid rgba(22,38,74,0.15)" }}
                  >
                    <p className="text-base font-bold mb-1.5" style={{ color: "#16264A" }}>{t("Research Disclaimer", "Aviso de investigación")}</p>
                    <p className="text-sm font-bold leading-relaxed" style={{ color: "#16264A" }}>
                      {t(
                        "All research peptides sold by Aurogen Biotech are intended for laboratory and scientific research purposes only. These compounds are not intended for human consumption and have not been evaluated by the FDA.",
                        "Todos los péptidos de investigación que vende Aurogen Biotech están destinados únicamente a fines de investigación científica y de laboratorio. Estos compuestos no son para consumo humano y no han sido evaluados por la FDA.",
                      )}
                    </p>
                  </div>
                </div>
              )}

              {activeTab === "specs" && (
                <div className="grid sm:grid-cols-2 gap-x-8">
                  {[
                    [t("Concentration", "Concentración"), product.concentration],
                    [t("Purity", "Pureza"), purityLabel(product.purity, lang)],
                    [t("Molecular Weight", "Peso molecular"), product.molecularWeight || t("N/A", "N/D")],
                    [t("Form", "Forma"), t("Lyophilized Powder", "Polvo liofilizado")],
                    [t("Solvent", "Solvente"), t("Bacteriostatic Water (BAC)", "Agua bacteriostática (BAC)")],
                    [t("Appearance", "Apariencia"), t("White to off-white powder", "Polvo de blanco a blanquecino")],
                    [t("Storage", "Almacenamiento"), storageLabel(product.storage, lang)],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="flex justify-between py-3 last:border-0"
                      style={{ borderBottom: "1px solid rgba(0,0,0,0.06)" }}
                    >
                      <span className="text-sm" style={{ color: "#6E6E73" }}>{k}</span>
                      <span className="text-sm font-medium text-right max-w-[55%]" style={{ color: "#1D1D1F" }}>{v}</span>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "faq" && (
                <div className="space-y-2">
                  {FAQ_ITEMS[lang].map((item, i) => (
                    <div
                      key={i}
                      className="rounded-xl overflow-hidden"
                      style={{ background: "#F5F4F0", border: "1px solid rgba(0,0,0,0.08)" }}
                    >
                      <button
                        onClick={() => setOpenFaq(openFaq === i ? null : i)}
                        className="w-full flex items-center justify-between px-5 py-4 text-left transition-colors"
                        style={{ background: openFaq === i ? "rgba(22,38,74,0.04)" : "transparent" }}
                      >
                        <span className="text-sm font-medium pr-4" style={{ color: "#1D1D1F" }}>{item.q}</span>
                        {openFaq === i
                          ? <ChevronUp className="w-4 h-4 shrink-0" style={{ color: "#6B7A8D" }} />
                          : <ChevronDown className="w-4 h-4 shrink-0" style={{ color: "#9E9EA8" }} />
                        }
                      </button>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateRows: openFaq === i ? "1fr" : "0fr",
                          opacity: openFaq === i ? 1 : 0,
                          transition: "grid-template-rows 250ms cubic-bezier(0.23, 1, 0.32, 1), opacity 200ms ease-out",
                        }}
                      >
                        <div style={{ overflow: "hidden", minHeight: 0 }}>
                          <div className="px-5 pb-4" style={{ borderTop: "1px solid rgba(0,0,0,0.06)" }}>
                            <p className="text-sm leading-relaxed pt-3" style={{ color: "#6E6E73" }}>{item.a}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

            </motion.div>
          </AnimatePresence>
        </div>

        {/* Related products */}
        {related.length > 0 && (
          <div>
            <h2
              className="text-3xl font-medium mb-6 text-center lg:text-left"
              style={{ fontFamily: "var(--font-heading, sans-serif)", color: "#1D1D1F" }}
            >
              {t("You may also need", "También podrías necesitar")}
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {related.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
            </div>
          </div>
        )}
      </div>

      {product.inStock && (
        <div
          className="lg:hidden fixed inset-x-0 bottom-0 z-40 transition-transform duration-300 ease-out"
          style={{
            transform: showStickyBuy ? "translateY(0)" : "translateY(110%)",
            background: "#FFFFFF",
            borderTop: "1px solid rgba(0,0,0,0.08)",
            paddingBottom: "max(12px, env(safe-area-inset-bottom))",
          }}
          aria-hidden={!showStickyBuy}
        >
          <div className="flex items-center gap-3 px-4 pt-3">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold truncate" style={{ color: "#111111" }}>
                {product.name} <span className="font-normal" style={{ color: "#6B6B6B" }}>· {product.concentration}</span>
              </p>
              <p className="text-[15px] font-semibold" style={{ color: "#111111" }}>${product.price}</p>
            </div>
            <button
              onClick={handleAdd}
              tabIndex={showStickyBuy ? 0 : -1}
              className="h-12 px-6 rounded-full text-[15px] font-semibold text-white shrink-0 transition-colors"
              style={{ background: added ? "#1B7A45" : "#111111" }}
            >
              {added ? t("Added", "Añadido") : t("Add to cart", "Añadir al carrito")}
            </button>
          </div>
        </div>
      )}

      {showNotify && (
        <NotifyModal
          productName={`${product.name} ${product.concentration}`}
          onClose={() => setShowNotify(false)}
        />
      )}
    </div>
  );
}

function ProductDetailVial() {
  return (
    <svg width="160" height="220" viewBox="0 0 160 220" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-[0_16px_40px_rgba(0,0,0,0.18)]">
      <rect x="48" y="0" width="64" height="26" rx="8" fill="url(#dcap)" />
      <rect x="58" y="22" width="44" height="10" rx="4" fill="#16264A" opacity="0.8" />
      <rect x="36" y="30" width="88" height="170" rx="20" fill="url(#dbody)" />
      <rect x="40" y="32" width="14" height="166" rx="7" fill="white" opacity="0.04" />
      <rect x="44" y="55" width="72" height="90" rx="8" fill="url(#dlabel)" />
      <rect x="44" y="55" width="72" height="3.5" rx="1.5" fill="#6B7A8D" opacity="0.7" />
      <text x="80" y="84" textAnchor="middle" fill="white" fontSize="22" fontWeight="bold" opacity="0.95" fontFamily="sans-serif">A</text>
      <text x="80" y="102" textAnchor="middle" fill="#6B7A8D" fontSize="9" fontWeight="bold" letterSpacing="3" fontFamily="sans-serif">AUROGEN</text>
      <text x="80" y="115" textAnchor="middle" fill="#6B7A8D" fontSize="7.5" letterSpacing="2" fontFamily="sans-serif">LABS</text>
      <text x="80" y="132" textAnchor="middle" fill="white" fontSize="13" fontWeight="bold" fontFamily="sans-serif">5MG</text>
      <text x="80" y="146" textAnchor="middle" fill="white" fontSize="7" fontFamily="sans-serif" opacity="0.55">PEPTIDE SOLUTION</text>
      <text x="80" y="156" textAnchor="middle" fill="white" fontSize="6.5" fontFamily="sans-serif" opacity="0.4">FOR RESEARCH ONLY</text>
      <rect x="38" y="178" width="84" height="20" rx="10" fill="#6B7A8D" opacity="0.12" />
      <defs>
        <linearGradient id="dcap" x1="48" y1="0" x2="112" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C8D0DA" /><stop offset="100%" stopColor="#6B7A8D" />
        </linearGradient>
        <linearGradient id="dbody" x1="36" y1="30" x2="124" y2="200" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2A2A2C" /><stop offset="40%" stopColor="#1D1D1F" /><stop offset="100%" stopColor="#111111" />
        </linearGradient>
        <linearGradient id="dlabel" x1="44" y1="55" x2="116" y2="145" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2A2A2C" /><stop offset="100%" stopColor="#1A1A1C" />
        </linearGradient>
      </defs>
    </svg>
  );
}
