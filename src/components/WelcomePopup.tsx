"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { X, Copy, Check, Loader2, ShieldCheck, Truck, FileCheck2, ChevronRight, Mail, ArrowRight } from "lucide-react";
import posthog from "posthog-js";
import Logo from "./Logo";
import { useLanguage } from "@/context/LanguageContext";
import { FIRST_ORDER_CODE, FIRST_ORDER_PCT } from "@/lib/promos";
import { FREE_SHIPPING_MIN } from "@/lib/shipping";

const SEEN_KEY = "aurogen_welcome_popup"; // set once shown, so it appears only on the first visit
const DELAY_MS = 6000;
const SKIP_PATHS = ["/admin", "/checkout", "/account", "/sign-in", "/sign-up", "/order", "/dashboard"];

const NAVY = "#16264A";
const INK = "#1D1D1F";
const MUTED = "#6E6E73";
const LINE = "rgba(22,38,74,0.14)";

type Step = "ask" | "email" | "code";
const STEPS: Step[] = ["ask", "email", "code"];

/**
 * First-visit offer: 10% off the first order. Asks what matters most to the visitor, takes an
 * email (newsletter) and then shows the first-order code. Waits until the age check and the
 * research agreement are done, and stays away from checkout, account and admin pages.
 */
export default function WelcomePopup() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false); // drives the enter/exit transition
  const [step, setStep] = useState<Step>("ask");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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

  function choose(answer: string) {
    try { posthog.capture("welcome_popup_answer", { answer }); } catch {}
    setStep("email");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(t("Enter a valid email.", "Escribe un correo válido."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      if (!res.ok) throw new Error();
      try { localStorage.setItem(SEEN_KEY, "claimed"); } catch {}
      setStep("code");
    } catch {
      setError(t("Something went wrong. Please try again.", "Algo salió mal. Inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(FIRST_ORDER_CODE);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  if (!open) return null;

  const options = [
    { icon: ShieldCheck, label: t("Verified purity", "Pureza verificada"), en: "Verified purity" },
    { icon: Truck, label: t("Fast fulfillment", "Envío rápido"), en: "Fast fulfillment" },
    { icon: FileCheck2, label: t("Clear COAs", "COAs claros"), en: "Clear COAs" },
  ];
  const stepIndex = STEPS.indexOf(step);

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

          {/* progress */}
          <div className="flex gap-1.5 mb-4 md:mb-5 md:pr-10" aria-hidden="true">
            {STEPS.map((s, i) => (
              <span
                key={s}
                className="h-1 flex-1 rounded-full transition-colors duration-300"
                style={{ background: i <= stepIndex ? NAVY : "rgba(22,38,74,0.12)" }}
              />
            ))}
          </div>

          <p className="text-[11px] font-semibold tracking-[0.22em] uppercase mb-2" style={{ color: "#6B7A8D" }}>
            {step === "code" ? t("You're in", "Listo") : t("Welcome offer", "Oferta de bienvenida")}
          </p>
          <h2
            id="welcome-title"
            className="mb-3"
            style={{ fontSize: "clamp(28px, 4.2vw, 40px)", lineHeight: 1.05, color: NAVY }}
          >
            {step === "code"
              ? t("Here's your code", "Aquí tienes tu código")
              : t(`Save ${FIRST_ORDER_PCT}% on your first order`, `Ahorra ${FIRST_ORDER_PCT}% en tu primera compra`)}
          </h2>

          {step === "ask" && (
            <>
              <p className="hidden sm:block text-[14.5px] leading-relaxed mb-5" style={{ color: MUTED }}>
                {t(
                  "Third-party tested peptides, fast UPS shipping and real people who answer. Tell us what you care about most.",
                  "Péptidos con análisis de terceros, envío rápido por UPS y personas reales que responden. Cuéntanos qué te importa más.",
                )}
              </p>
              <p className="font-semibold text-[14.5px] mb-3" style={{ color: INK }}>
                {t("What matters most in a research supply partner?", "¿Qué es lo más importante en un proveedor de investigación?")}
              </p>
              <div className="space-y-2.5">
                {options.map(({ icon: Icon, label, en }) => (
                  <button
                    key={en}
                    onClick={() => choose(en)}
                    className="group w-full flex items-center gap-3 px-3.5 py-2.5 md:py-3 rounded-xl text-left transition-all duration-200 hover:-translate-y-px"
                    style={{ border: `1px solid ${LINE}`, background: "#FFFFFF" }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = NAVY; e.currentTarget.style.background = "rgba(22,38,74,0.04)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = LINE; e.currentTarget.style.background = "#FFFFFF"; }}
                  >
                    <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ background: "rgba(22,38,74,0.08)", color: NAVY }}>
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    <span className="flex-1 text-[15px] font-semibold" style={{ color: INK }}>{label}</span>
                    <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" style={{ color: MUTED }} />
                  </button>
                ))}
              </div>
            </>
          )}

          {step === "email" && (
            <form onSubmit={submit}>
              <p className="text-[14.5px] leading-relaxed mb-5" style={{ color: MUTED }}>
                {t(
                  "Enter your email to unlock your code. We'll also send restock notices and lab guides — no spam.",
                  "Escribe tu correo para ver tu código. También te enviaremos avisos de reposición y guías de laboratorio, sin spam.",
                )}
              </p>
              <label className="relative block mb-3">
                <span className="sr-only">Email</span>
                <Mail className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2" style={{ color: MUTED }} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("you@email.com", "tu@email.com")}
                  autoComplete="email"
                  autoFocus
                  className="w-full h-12 pl-11 pr-4 rounded-xl text-[15px] focus:outline-none transition-colors"
                  style={{ border: `1px solid ${error ? "#DC2626" : "rgba(0,0,0,0.15)"}`, color: INK }}
                  onFocus={(e) => { if (!error) e.currentTarget.style.borderColor = NAVY; }}
                  onBlur={(e) => { if (!error) e.currentTarget.style.borderColor = "rgba(0,0,0,0.15)"; }}
                />
              </label>
              {error && <p className="text-xs mb-3" style={{ color: "#DC2626" }}>{error}</p>}
              <button
                type="submit"
                disabled={busy}
                className="w-full h-12 rounded-xl text-[15px] font-semibold text-white flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-60"
                style={{ background: NAVY, boxShadow: "0 8px 20px rgba(22,38,74,0.25)" }}
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {t(`Unlock ${FIRST_ORDER_PCT}% off`, `Desbloquear ${FIRST_ORDER_PCT}% de descuento`)}
                {!busy && <ArrowRight className="w-4 h-4" />}
              </button>
              <button type="button" onClick={close} className="block mx-auto mt-4 text-xs underline underline-offset-2" style={{ color: MUTED }}>
                {t("No thanks", "No, gracias")}
              </button>
            </form>
          )}

          {step === "code" && (
            <>
              <p className="text-[14.5px] leading-relaxed mb-5" style={{ color: MUTED }}>
                {t(
                  "Apply it at checkout on your first order. One discount per order.",
                  "Aplícalo al pagar en tu primera compra. Un descuento por pedido.",
                )}
              </p>
              <button
                onClick={copy}
                className="relative w-full h-16 rounded-xl flex items-center justify-center gap-3 mb-3"
                style={{ border: `2px dashed ${NAVY}`, color: NAVY, background: "rgba(22,38,74,0.04)" }}
                aria-label={t("Copy code", "Copiar código")}
              >
                <span className="text-[22px] font-bold tracking-[0.18em]">{FIRST_ORDER_CODE}</span>
                <span className="flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full" style={{ background: copied ? "#1B7A45" : NAVY, color: "#FFFFFF" }}>
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? t("Copied", "Copiado") : t("Copy", "Copiar")}
                </span>
              </button>
              <Link
                href="/shop"
                onClick={close}
                className="w-full h-12 rounded-xl text-[15px] font-semibold text-white flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
                style={{ background: NAVY, boxShadow: "0 8px 20px rgba(22,38,74,0.25)" }}
              >
                {t("Shop now", "Comprar ahora")} <ArrowRight className="w-4 h-4" />
              </Link>
            </>
          )}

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
