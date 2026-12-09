"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { X, Copy, Check, ArrowRight } from "lucide-react";
import posthog from "posthog-js";
import Logo from "./Logo";
import { useLanguage } from "@/context/LanguageContext";
import { FIRST_ORDER_CODE, FIRST_ORDER_PCT } from "@/lib/promos";
import { FREE_SHIPPING_MIN } from "@/lib/shipping";

const SEEN_KEY = "aurogen_welcome_popup"; // set once shown, so it appears only on the first visit
const DELAY_MS = 6000;
const SKIP_PATHS = ["/admin", "/checkout", "/account", "/sign-in", "/sign-up", "/order", "/dashboard"];

const NAVY = "#16264A";
const MUTED = "#6E6E73";


/**
 * First-visit offer, kept light: tells the visitor about 10% off the first order and shows the
 * code. Nothing is asked here; the account is created only at checkout, which is where the
 * discount is redeemed. Shows once, after the age check and research agreement, and never on
 * checkout, account or admin pages.
 */
export default function WelcomePopup() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false); // drives the enter/exit transition
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (SKIP_PATHS.some((p) => pathname?.startsWith(p))) return;
    try {
      if (localStorage.getItem(SEEN_KEY)) return;
    } catch {
      return;
    }
    let started = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Start counting once the visitor is past the age check and research agreement.
    const id = setInterval(() => {
      let ready = false;
      try {
        ready = !!sessionStorage.getItem("aurogen_age_verified") && !!sessionStorage.getItem("aurogen_research_agreed");
      } catch {}
      if (!ready || started) return;
      started = true;
      clearInterval(id);
      timer = setTimeout(() => {
        try { localStorage.setItem(SEEN_KEY, "shown"); } catch {}
        setOpen(true);
        requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      }, DELAY_MS);
    }, 1000);
    return () => {
      clearInterval(id);
      if (timer) clearTimeout(timer);
    };
  }, [pathname]);

  function close() {
    setShown(false);
    setTimeout(() => setOpen(false), 250);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(FIRST_ORDER_CODE);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[9990] flex items-center justify-center p-4 transition-opacity duration-300"
      style={{ background: "rgba(10,14,22,0.55)", backdropFilter: "blur(3px)", opacity: shown ? 1 : 0 }}
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
    >
      <div
        className="relative w-full max-w-[420px] md:max-w-[820px] max-h-[92vh] overflow-y-auto rounded-[22px] grid md:grid-cols-[0.92fr_1.08fr] transition-all duration-300 ease-out"
        style={{
          background: "#FFFFFF",
          boxShadow: "0 30px 80px rgba(0,0,0,0.28)",
          opacity: shown ? 1 : 0,
          transform: shown ? "translateY(0) scale(1)" : "translateY(14px) scale(0.98)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={close}
          aria-label={t("Close", "Cerrar")}
          className="absolute z-10 top-3 right-3 md:top-4 md:right-4 w-9 h-9 rounded-full flex items-center justify-center transition-colors hover:bg-black/5"
          style={{ color: MUTED, background: "rgba(255,255,255,0.9)" }}
        >
          <X className="w-5 h-5" />
        </button>

        {/* Product side */}
        <div className="relative h-32 md:h-auto md:min-h-[520px] overflow-hidden" style={{ background: "#EBEBEB" }}>
          <Image
            src="/promo/welcome-vials.webp"
            alt=""
            fill
            sizes="(max-width: 767px) 420px, 380px"
            quality={90}
            className="object-cover object-[center_40%] md:object-center"
            priority
          />
          {/* fade into the white card on phones */}
          <div className="absolute inset-x-0 bottom-0 h-10 md:hidden" style={{ background: "linear-gradient(to bottom, rgba(255,255,255,0), #FFFFFF)" }} />
          <div
            className="absolute top-3 left-3 md:top-4 md:left-4 flex flex-col items-center justify-center w-[64px] h-[64px] md:w-[92px] md:h-[92px] rounded-full text-white"
            style={{ background: NAVY, boxShadow: "0 10px 24px rgba(22,38,74,0.35)" }}
          >
            <span className="text-[19px] md:text-[28px] font-bold leading-none">{FIRST_ORDER_PCT}%</span>
            <span className="text-[10px] md:text-[11px] tracking-[0.18em] uppercase mt-1 opacity-85">{t("off", "dto.")}</span>
          </div>
        </div>

        {/* Content side */}
        <div className="relative px-6 sm:px-8 pt-3 md:pt-9 pb-6 md:pb-7 flex flex-col">

          <div className="hidden md:block mb-6">
            <Logo height={30} />
          </div>

          <p className="text-[11px] font-semibold tracking-[0.22em] uppercase mb-2" style={{ color: "#6B7A8D" }}>
            {t("Welcome offer", "Oferta de bienvenida")}
          </p>
          <h2
            id="welcome-title"
            className="mb-3 md:pr-8"
            style={{ fontSize: "clamp(28px, 4.2vw, 40px)", lineHeight: 1.05, color: NAVY }}
          >
            {t(`${FIRST_ORDER_PCT}% off your first order`, `${FIRST_ORDER_PCT}% de descuento en tu primera compra`)}
          </h2>
          <p className="text-[14.5px] leading-relaxed mb-5" style={{ color: MUTED }}>
            {t(
              "Browse freely. When you're ready to buy, create your free account at checkout and choose \"First order\" — the discount is applied automatically.",
              "Navega con calma. Cuando vayas a comprar, crea tu cuenta gratis al pagar y elige \"Primera compra\": el descuento se aplica solo.",
            )}
          </p>

          <button
            onClick={copy}
            className="relative w-full h-14 rounded-xl flex items-center justify-center gap-3 mb-3"
            style={{ border: `2px dashed ${NAVY}`, color: NAVY, background: "rgba(22,38,74,0.04)" }}
            aria-label={t("Copy code", "Copiar código")}
          >
            <span className="text-[20px] font-bold tracking-[0.18em]">{FIRST_ORDER_CODE}</span>
            <span className="flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full" style={{ background: copied ? "#1B7A45" : NAVY, color: "#FFFFFF" }}>
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? t("Copied", "Copiado") : t("Copy", "Copiar")}
            </span>
          </button>

          <Link
            href="/shop"
            onClick={() => { try { posthog.capture("welcome_popup_shop_click"); } catch {} close(); }}
            className="w-full h-12 rounded-xl text-[15px] font-semibold text-white flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
            style={{ background: NAVY, boxShadow: "0 8px 20px rgba(22,38,74,0.25)" }}
          >
            {t("Shop now", "Ver la tienda")} <ArrowRight className="w-4 h-4" />
          </Link>
          <button type="button" onClick={close} className="block mx-auto mt-3 text-[13px] underline underline-offset-2" style={{ color: MUTED }}>
            {t("Keep browsing", "Seguir navegando")}
          </button>

          <div className="mt-auto pt-5 md:pt-6">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-1 text-[11.5px]" style={{ color: MUTED }}>
              <span className="flex items-center gap-1"><Check className="w-3.5 h-3.5" style={{ color: "#1B7A45" }} />{t("COA for every lot", "COA en cada lote")}</span>
              <span className="flex items-center gap-1"><Check className="w-3.5 h-3.5" style={{ color: "#1B7A45" }} />{t(`Free UPS shipping $${FREE_SHIPPING_MIN}+`, `Envío gratis desde $${FREE_SHIPPING_MIN}`)}</span>
            </div>
            <p className="text-[10.5px] mt-2 text-center md:text-left" style={{ color: "#9E9EA8" }}>
              {t("For research use only · Not for human consumption", "Solo para investigación · No apto para consumo humano")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
