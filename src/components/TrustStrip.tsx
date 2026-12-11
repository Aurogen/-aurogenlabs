"use client";

import Link from "next/link";
import { ShieldCheck, FileText, Truck, FlaskConical } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { SAME_DAY_CUTOFF } from "@/lib/shipping";

/** Four short trust points shown right under the product lineup on the home page. */
export default function TrustStrip() {
  const { t } = useLanguage();
  const items = [
    { icon: ShieldCheck, title: t("Third-party tested", "Análisis de laboratorio externo"), sub: t("HPLC purity and mass spec identity", "Pureza por HPLC e identidad por masas"), href: "/quality" },
    { icon: FileText, title: t("COA for every lot", "COA de cada lote"), sub: t("Download it before you buy", "Descárgalo antes de comprar"), href: "/quality" },
    { icon: Truck, title: t("Ships from the USA", "Se envía desde EE. UU."), sub: t(`Same day before ${SAME_DAY_CUTOFF}`, `El mismo día antes de las ${SAME_DAY_CUTOFF}`), href: "/shipping" },
    { icon: FlaskConical, title: t("Research use only", "Solo para investigación"), sub: t("Not for human consumption", "No apto para consumo humano"), href: "/disclaimer" },
  ];
  return (
    <section style={{ background: "#FFFFFF", borderTop: "1px solid rgba(0,0,0,0.08)", borderBottom: "1px solid rgba(0,0,0,0.08)" }}>
      <div className="max-w-7xl mx-auto grid grid-cols-2 lg:grid-cols-4">
        {items.map(({ icon: Icon, title, sub, href }, i) => (
          <Link
            key={title}
            href={href}
            className={`flex items-center gap-3 px-4 sm:px-6 py-5 transition-colors hover:bg-black/[0.02] border-black/[0.08] ${
              ["", "border-l", "border-t lg:border-t-0 lg:border-l", "border-l border-t lg:border-t-0"][i]
            }`}
          >
            <Icon className="w-5 h-5 shrink-0" style={{ color: "#16264A" }} />
            <span className="min-w-0">
              <span className="block text-sm font-medium" style={{ color: "#1D1D1F" }}>{title}</span>
              <span className="block text-xs" style={{ color: "#6E6E73" }}>{sub}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
