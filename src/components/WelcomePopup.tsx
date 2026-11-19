"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { X, Copy, Check, Loader2 } from "lucide-react";
import posthog from "posthog-js";
import Logo from "./Logo";
import { useLanguage } from "@/context/LanguageContext";
import { FIRST_ORDER_CODE, FIRST_ORDER_PCT } from "@/lib/promos";

const SEEN_KEY = "aurogen_welcome_popup"; // set once shown, so it appears only on the first visit
const DELAY_MS = 6000;
const SKIP_PATHS = ["/admin", "/checkout", "/account", "/sign-in", "/sign-up", "/order", "/dashboard"];

const NAVY = "#16264A";
const INK = "#1D1D1F";
const MUTED = "#6E6E73";

/**
 * First-visit offer: 10% off the first order. Asks what matters most to the visitor, takes an
 * email (newsletter) and then shows the first-order code. Waits until the age check and the
 * research agreement are done, and stays away from checkout, account and admin pages.
 */
export default function WelcomePopup() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"ask" | "email" | "code">("ask");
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
    let shown = false;
    // Start counting once the visitor is past the age check and research agreement.
    const id = setInterval(() => {
      let ready = false;
      try {
        ready = !!sessionStorage.getItem("aurogen_age_verified") && !!sessionStorage.getItem("aurogen_research_agreed");
      } catch {}
      if (!ready || shown) return;
      shown = true;
      clearInterval(id);
      setTimeout(() => {
        try { localStorage.setItem(SEEN_KEY, "shown"); } catch {}
        setOpen(true);
      }, DELAY_MS);
    }, 1000);
    return () => clearInterval(id);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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
    t("Verified purity", "Pureza verificada"),
    t("Fast fulfillment", "Envío rápido"),
    t("Clear COAs", "COAs claros"),
  ];

  return (
    <div
      className="fixed inset-0 z-[9990] flex items-center justify-center px-4"
      style={{ background: "rgba(0,0,0,0.55)" }}
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
    >
      <div
        className="relative w-full max-w-md rounded-2xl overflow-hidden text-center"
        style={{ background: "#FFFFFF", boxShadow: "0 24px 64px rgba(0,0,0,0.18)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ height: 4, background: NAVY }} />
        <button
          onClick={() => setOpen(false)}
          aria-label={t("Close", "Cerrar")}
          className="absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center transition-opacity hover:opacity-70"
          style={{ color: MUTED }}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="px-7 pt-8 pb-7">
          <div className="flex justify-center mb-5">
            <Logo height={34} />
          </div>

          <h2
            id="welcome-title"
            className="mb-3"
            style={{ fontFamily: "var(--font-heading, serif)", fontSize: "clamp(30px, 7vw, 40px)", lineHeight: 1.05, color: NAVY, fontWeight: 600 }}
          >
            {step === "code"
              ? t(`Your ${FIRST_ORDER_PCT}% code`, `Tu código del ${FIRST_ORDER_PCT}%`)
              : t(`Save ${FIRST_ORDER_PCT}% on your first order`, `Ahorra ${FIRST_ORDER_PCT}% en tu primera compra`)}
          </h2>

          {step === "ask" && (
            <>
              <p className="text-[15px] leading-relaxed mb-6" style={{ color: MUTED }}>
                {t(
                  "Third-party tested peptides, fast UPS shipping and real people who answer. Tell us what you care about most.",
                  "Péptidos con análisis de terceros, envío rápido por UPS y personas reales que responden. Cuéntanos qué es lo que más te importa.",
                )}
              </p>
              <p className="font-semibold text-[15px] mb-4" style={{ color: INK }}>
                {t("What matters most in a research supply partner?", "¿Qué es lo más importante en un proveedor de investigación?")}
              </p>
              <div className="space-y-2.5">
                {options.map((o) => (
                  <button
                    key={o}
                    onClick={() => choose(o)}
                    className="w-full h-12 rounded-xl text-[15px] font-semibold text-white transition-opacity hover:opacity-90"
                    style={{ background: NAVY }}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === "email" && (
            <form onSubmit={submit}>
              <p className="text-[15px] leading-relaxed mb-5" style={{ color: MUTED }}>
                {t(
                  "Enter your email to unlock your code. We'll also send you restock notices and lab guides — no spam.",
                  "Escribe tu correo para ver tu código. También te enviaremos avisos de reposición y guías de laboratorio, sin spam.",
                )}
              </p>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("you@email.com", "tu@email.com")}
                autoComplete="email"
                autoFocus
                className="w-full h-12 px-4 rounded-xl text-[15px] border focus:outline-none mb-3"
                style={{ border: "1px solid rgba(0,0,0,0.15)", color: INK }}
              />
              {error && <p className="text-xs mb-3" style={{ color: "#DC2626" }}>{error}</p>}
              <button
                type="submit"
                disabled={busy}
                className="w-full h-12 rounded-xl text-[15px] font-semibold text-white flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-60"
                style={{ background: NAVY }}
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                {t(`Get my ${FIRST_ORDER_PCT}% off`, `Quiero mi ${FIRST_ORDER_PCT}% de descuento`)}
              </button>
              <button type="button" onClick={() => setOpen(false)} className="mt-4 text-xs underline" style={{ color: MUTED }}>
                {t("No thanks", "No, gracias")}
              </button>
            </form>
          )}

          {step === "code" && (
            <>
              <p className="text-[15px] leading-relaxed mb-5" style={{ color: MUTED }}>
                {t(
                  "Use it at checkout on your first order. One discount per order.",
                  "Úsalo al pagar en tu primera compra. Un descuento por pedido.",
                )}
              </p>
              <button
                onClick={copy}
                className="w-full h-14 rounded-xl flex items-center justify-center gap-3 mb-3 transition-colors"
                style={{ border: `2px dashed ${NAVY}`, color: NAVY, background: "rgba(22,38,74,0.04)" }}
                aria-label={t("Copy code", "Copiar código")}
              >
                <span className="text-xl font-bold tracking-[0.15em]">{FIRST_ORDER_CODE}</span>
                {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              </button>
              <Link
                href="/shop"
                onClick={() => setOpen(false)}
                className="w-full h-12 rounded-xl text-[15px] font-semibold text-white flex items-center justify-center transition-opacity hover:opacity-90"
                style={{ background: NAVY }}
              >
                {t("Shop now", "Comprar ahora")}
              </Link>
            </>
          )}

          <p className="text-[11px] mt-6" style={{ color: "#9E9EA8" }}>
            {t("For research use only · Not for human consumption", "Solo para investigación · No apto para consumo humano")}
          </p>
        </div>
      </div>
    </div>
  );
}
