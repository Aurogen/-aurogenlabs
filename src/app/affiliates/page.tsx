"use client";

import { useEffect, useState } from "react";
import { CheckCircle, ArrowRight, Loader2, Link2, Ticket, Wallet, Check, ExternalLink } from "lucide-react";
import Link from "next/link";
import PageHero from "@/components/PageHero";
import { useUser } from "@clerk/nextjs";
import { useLanguage } from "@/context/LanguageContext";
import type { FormField, PartnerFormConfig } from "@/lib/partner-form";
import { partnerFormText } from "@/lib/partner-form-es";
import { SOCIAL } from "@/lib/contact";
import { AFFILIATE_COMMISSION_PCT, AFFILIATE_DEFAULT_PCT } from "@/lib/promos";

const INK = "#1D1D1F";
const MUTED = "#6E6E73";
const BLUE = "#16264A";
const INPUT_STYLE = { background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.12)", color: INK };
const INPUT_CLASS =
  "w-full px-4 py-3 rounded-xl text-base sm:text-sm focus:outline-none transition-colors focus:border-black/30";
const LABEL_CLASS = "block text-sm font-semibold mb-1.5";

type Answer = string | string[] | boolean;

export default function PartnersPage() {
  const { t, lang } = useLanguage();
  const { user } = useUser();
  const [form, setForm] = useState<PartnerFormConfig | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [honeypot, setHoneypot] = useState("");
  // Social profiles the applicant opened after ticking the follow-and-repost commitment.
  const [opened, setOpened] = useState<string[]>([]);
  const socials = SOCIAL.filter((x) => x.href && (x.name === "Instagram" || x.name === "TikTok"));
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/partner-form")
      .then((r) => r.json())
      .then((d) => alive && setForm(d.form))
      .catch(() => alive && setLoadError(true));
    return () => {
      alive = false;
    };
  }, []);

  // Prefill from the signed-in account until the visitor types their own.
  const nameValue = name || (user ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() : "");
  const emailValue = email || user?.primaryEmailAddress?.emailAddress || "";

  const setAnswer = (id: string, v: Answer) => setAnswers((a) => ({ ...a, [id]: v }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (status === "loading") return;
    if (answers.social_commit === true && socials.some((x) => !opened.includes(x.name))) {
      setError(t("Open our Instagram and TikTok, follow us there, then submit again.", "Abre nuestro Instagram y TikTok, síguenos y vuelve a enviar."));
      return;
    }
    setStatus("loading");
    setError("");
    try {
      const res = await fetch("/api/affiliates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nameValue, email: emailValue, answers, company_url: honeypot }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatus("success");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        const msg: string | undefined = data.error;
        const ref = msg?.match(/\(ref [^)]+\)/)?.[0] ?? "";
        setError(
          !msg
            ? t("Something went wrong. Please try again.", "Algo salió mal. Inténtalo de nuevo.")
            : lang === "es" && msg.startsWith("We couldn't save")
              ? `No pudimos guardar tu solicitud. Inténtalo de nuevo. ${ref}`.trim()
              : lang === "es" && msg.startsWith("We already have a pending")
                ? "Ya tenemos una solicitud pendiente con este correo. Te responderemos pronto."
                : lang === "es" && msg.startsWith("This email is already a partner")
                  ? "Este correo ya es partner. Inicia sesión para abrir tu portal de afiliado."
                  : msg,
        );
        setStatus("idle");
      }
    } catch {
      setError(t("Connection error. Please try again.", "Error de conexión. Inténtalo de nuevo."));
      setStatus("idle");
    }
  }

  if (status === "success") {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-16" style={{ background: "#F5F4F0" }}>
        <div className="text-center max-w-md">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
            style={{ background: "rgba(27,122,69,0.08)", border: "1px solid rgba(27,122,69,0.15)" }}
          >
            <CheckCircle className="w-7 h-7" style={{ color: "#1B7A45" }} />
          </div>
          <h1 className="text-2xl font-bold mb-3" style={{ color: INK }}>
            {t("Application received", "Solicitud recibida")}
          </h1>
          <p className="text-sm leading-relaxed mb-6 whitespace-pre-line" style={{ color: MUTED }}>
            {partnerFormText(form?.successMessage, lang)}
          </p>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold text-white"
            style={{ background: INK }}
          >
            {t("Browse products", "Ver productos")}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const steps = [
    { icon: CheckCircle, title: t("Apply", "Aplica"), desc: t("Fill out the form. Our team reviews every application.", "Llena el formulario. Nuestro equipo revisa cada solicitud.") },
    { icon: Link2, title: t("Get your link", "Recibe tu link"), desc: t("Approved partners get a unique link to share anywhere.", "Los partners aprobados reciben un link único para compartir.") },
    { icon: Ticket, title: t("And your coupon", "Y tu cupón"), desc: t(`A personal code that gives your audience ${AFFILIATE_DEFAULT_PCT}% off.`, `Un código personal que da ${AFFILIATE_DEFAULT_PCT}% de descuento a tu audiencia.`) },
    { icon: Wallet, title: t(`Earn ${AFFILIATE_COMMISSION_PCT}% commission`, `Gana ${AFFILIATE_COMMISSION_PCT}% de comisión`), desc: t("On every paid sale through your link or coupon.", "Por cada venta pagada con tu link o cupón.") },
  ];

  return (
    <div style={{ background: "#F5F4F0" }}>
      <PageHero
        eyebrow={t("Partner program", "Programa de partners")}
        title={t("Become an Aurogen Biotech partner", "Conviértete en partner de Aurogen Biotech")}
        subtitle={t(
          "For creators, educators and communities in the research space. Share Aurogen Biotech with your audience and earn commission on every referred sale.",
          "Para creadores, educadores y comunidades del mundo de la investigación. Comparte Aurogen Biotech con tu audiencia y gana comisión por cada venta referida."
        )}
      >
        <a
          href="#apply"
          className="inline-flex items-center gap-2 h-12 px-7 rounded-full text-[15px] font-semibold transition-opacity hover:opacity-90"
          style={{ background: "#FFFFFF", color: INK }}
        >
          {t("Apply now", "Aplicar ahora")}
          <ArrowRight className="w-4 h-4" />
        </a>
      </PageHero>

      {/* How it works */}
      <section className="max-w-5xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {steps.map((s, i) => (
            <div key={s.title} className="p-5 rounded-2xl text-center sm:text-left" style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}>
              <div className="flex items-center justify-center sm:justify-start gap-2 mb-2">
                <span className="w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center" style={{ background: "rgba(22,38,74,0.1)", color: BLUE }}>
                  {i + 1}
                </span>
                <p className="font-semibold text-sm" style={{ color: INK }}>{s.title}</p>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: MUTED }}>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Form */}
      <section id="apply" className="max-w-2xl mx-auto px-4 pb-20 scroll-mt-24">
        <div className="p-6 md:p-8 rounded-2xl" style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}>
          {!form ? (
            <div className="py-10 text-center">
              {loadError ? (
                <p className="text-sm" style={{ color: MUTED }}>{t("Couldn't load the form. Please refresh the page.", "No se pudo cargar el formulario. Recarga la página.")}</p>
              ) : (
                <Loader2 className="w-6 h-6 animate-spin mx-auto" style={{ color: MUTED }} />
              )}
            </div>
          ) : !form.enabled ? (
            <div className="py-8 text-center">
              <h2 className="text-xl font-bold mb-2" style={{ color: INK }}>{t("Applications are closed", "Las solicitudes están cerradas")}</h2>
              <p className="text-sm" style={{ color: MUTED }}>{t("We're not accepting new partners right now. Please check back soon.", "No estamos aceptando nuevos partners por ahora. Vuelve pronto.")}</p>
            </div>
          ) : (
            <>
              <h2 className="text-2xl font-medium mb-2 text-center sm:text-left" style={{ color: INK, fontFamily: "var(--font-heading, sans-serif)" }}>
                {partnerFormText(form.title, lang)}
              </h2>
              {form.intro && (
                <p className="text-sm leading-relaxed mb-6 whitespace-pre-line text-center sm:text-left" style={{ color: MUTED }}>{partnerFormText(form.intro, lang)}</p>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="pf-name" className={LABEL_CLASS} style={{ color: INK }}>
                      {t("Full name", "Nombre completo")} <span style={{ color: "#C0392B" }}>*</span>
                    </label>
                    <input id="pf-name" required autoComplete="name" value={nameValue} onChange={(e) => setName(e.target.value)} className={INPUT_CLASS} style={INPUT_STYLE} />
                  </div>
                  <div>
                    <label htmlFor="pf-email" className={LABEL_CLASS} style={{ color: INK }}>
                      {t("Email", "Correo electrónico")} <span style={{ color: "#C0392B" }}>*</span>
                    </label>
                    <input id="pf-email" required type="email" autoComplete="email" value={emailValue} onChange={(e) => setEmail(e.target.value)} className={INPUT_CLASS} style={INPUT_STYLE} />
                  </div>
                </div>

                {form.fields.map((f) => (
                  <div key={f.id}>
                    <DynamicField field={f} value={answers[f.id]} onChange={(v) => setAnswer(f.id, v)} />
                    {f.id === "social_commit" && answers.social_commit === true && socials.length > 0 && (
                      <div className="mt-3 ml-7 p-4 rounded-xl" style={{ background: "rgba(22,38,74,0.04)", border: "1px solid rgba(22,38,74,0.12)" }}>
                        <p className="text-xs mb-3" style={{ color: MUTED }}>
                          {t("Open each profile, follow us, and turn on notifications so you can repost our new posts:", "Abre cada perfil, síguenos y activa las notificaciones para repostear nuestras publicaciones nuevas:")}
                        </p>
                        <div className="flex flex-wrap gap-2.5">
                          {socials.map((x) => {
                            const done = opened.includes(x.name);
                            return (
                              <a
                                key={x.name}
                                href={x.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => setOpened((o) => (o.includes(x.name) ? o : [...o, x.name]))}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90"
                                style={{ background: x.name === "Instagram" ? "linear-gradient(45deg, #F58529 0%, #DD2A7B 45%, #8134AF 75%, #515BD4 100%)" : "#000000" }}
                              >
                                {done ? <Check className="w-4 h-4" /> : <ExternalLink className="w-4 h-4" />}
                                {t(`Follow on ${x.name}`, `Seguir en ${x.name}`)}
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {/* Honeypot for bots */}
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="absolute -left-[9999px] w-px h-px opacity-0"
                  name="company_url"
                />

                {error && (
                  <p role="alert" className="text-sm px-4 py-3 rounded-xl" style={{ background: "rgba(192,57,43,0.08)", color: "#C0392B" }}>
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="w-full flex items-center justify-center gap-2 py-4 rounded-full font-semibold text-sm text-white transition-opacity disabled:opacity-50"
                  style={{ background: INK }}
                >
                  {status === "loading" ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                  {status === "loading" ? t("Sending…", "Enviando…") : t("Submit application", "Enviar solicitud")}
                </button>
                <p className="text-xs text-center" style={{ color: "#9E9EA8" }}>
                  {t("Already a partner?", "¿Ya eres partner?")}{" "}
                  <Link href="/account/affiliate" className="underline" style={{ color: MUTED }}>
                    {t("Open your portal", "Abre tu portal")}
                  </Link>
                </p>
              </form>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function DynamicField({ field: f, value, onChange }: { field: FormField; value: Answer | undefined; onChange: (v: Answer) => void }) {
  const { lang } = useLanguage();
  const tr = (text?: string) => partnerFormText(text, lang);
  const id = `pf-${f.id}`;
  const required = <span style={{ color: "#C0392B" }}> *</span>;
  const help = f.help ? <p className="text-xs mt-1.5" style={{ color: "#9E9EA8" }}>{tr(f.help)}</p> : null;

  if (f.type === "consent") {
    return (
      <label className="flex items-start gap-3 text-sm leading-relaxed cursor-pointer" style={{ color: INK }}>
        <input type="checkbox" required={f.required} checked={value === true} onChange={(e) => onChange(e.target.checked)} className="mt-1 w-4 h-4 shrink-0" />
        <span>
          {tr(f.label)}
          {f.required && required}
          {help}
        </span>
      </label>
    );
  }

  if (f.type === "radio" || f.type === "checkboxes") {
    const multi = f.type === "checkboxes";
    const selected = multi ? ((value as string[] | undefined) ?? []) : value;
    return (
      <fieldset>
        <legend className={LABEL_CLASS} style={{ color: INK }}>
          {tr(f.label)}
          {f.required && required}
        </legend>
        <div className="grid sm:grid-cols-2 gap-2">
          {f.options!.map((o) => {
            const checked = multi ? (selected as string[]).includes(o) : selected === o;
            return (
              <label
                key={o}
                className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm cursor-pointer"
                style={{ border: `1px solid ${checked ? BLUE : "rgba(0,0,0,0.12)"}`, background: checked ? "rgba(22,38,74,0.05)" : "#FFFFFF", color: INK }}
              >
                <input
                  type={multi ? "checkbox" : "radio"}
                  name={id}
                  required={!multi && f.required}
                  checked={checked}
                  onChange={() =>
                    multi
                      ? onChange(checked ? (selected as string[]).filter((x) => x !== o) : [...(selected as string[]), o])
                      : onChange(o)
                  }
                />
                {tr(o)}
              </label>
            );
          })}
        </div>
        {help}
      </fieldset>
    );
  }

  const common = {
    id,
    required: f.required,
    placeholder: tr(f.placeholder) || undefined,
    value: typeof value === "string" ? value : "",
    className: INPUT_CLASS,
    style: INPUT_STYLE,
  };

  return (
    <div>
      <label htmlFor={id} className={LABEL_CLASS} style={{ color: INK }}>
        {tr(f.label)}
        {f.required && required}
      </label>
      {f.type === "textarea" ? (
        <textarea {...common} rows={4} className={`${INPUT_CLASS} resize-y`} onChange={(e) => onChange(e.target.value)} />
      ) : f.type === "select" ? (
        <select {...common} onChange={(e) => onChange(e.target.value)}>
          <option value="">—</option>
          {f.options!.map((o) => (
            <option key={o} value={o}>{tr(o)}</option>
          ))}
        </select>
      ) : (
        <input
          {...common}
          type={f.type === "phone" ? "tel" : f.type === "number" ? "number" : f.type === "url" ? "text" : f.type}
          inputMode={f.type === "url" ? "url" : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {help}
    </div>
  );
}
