import type { Metadata } from "next";
import { FlaskConical, FileCheck } from "lucide-react";
import T from "@/components/T";
import PageHero from "@/components/PageHero";

export const metadata: Metadata = {
  title: "Research Center",
  description: "Research resources for peptide scientists: reconstitution guides and certificates of analysis. For laboratory use only.",
};

const RESOURCES = [
  { icon: FlaskConical, title: "Reconstitution Guides", title_es: "Guías de reconstitución", desc_es: "Pasos generales de laboratorio para preparar soluciones madre a partir de material liofilizado.", desc: "General laboratory steps for preparing stock solutions from lyophilized material.", href: "#reconstitution" },
  { icon: FileCheck, title: "Certificates of Analysis", title_es: "Certificados de análisis", desc_es: "Accede a los CoA de laboratorios externos de cada lote, con pureza, identidad y trazabilidad del lote incluidas.", desc: "Access third-party CoAs for every batch — purity, identity, and lot traceability included.", href: "/quality" },
];

const RECON_STEPS = [
  { step: "1", title: "Gather supplies", title_es: "Reúne los materiales", desc_es: "Solvente apropiado para el ensayo, pipetas calibradas, guantes y alcohol isopropílico al 70%.", desc: "Assay-appropriate solvent, calibrated pipettes, gloves and 70% isopropyl alcohol." },
  { step: "2", title: "Sterilize", title_es: "Esteriliza", desc_es: "Limpia el septo del vial y el área de trabajo con alcohol y deja secar antes de abrir.", desc: "Wipe the vial septum and work area with alcohol and allow to dry before opening." },
  { step: "3", title: "Add solvent", title_es: "Agrega el solvente", desc_es: "Agrega el solvente lentamente por la pared del vial, no directamente sobre el polvo. El volumen lo define la concentración que requiera tu ensayo.", desc: "Add solvent slowly along the vial wall — not directly onto the powder. Volume is set by the concentration your assay requires." },
  { step: "4", title: "Gentle mixing", title_es: "Mezcla suavemente", desc_es: "Haz rodar el vial suavemente entre los dedos. NO lo agites. Deja que el polvo se disuelva por completo (1–2 minutos).", desc: "Roll the vial gently between your fingers. Do NOT shake. Allow powder to dissolve fully (1–2 minutes)." },
  { step: "5", title: "Storage", title_es: "Almacenamiento", desc_es: "Guarda la solución a 2–8 °C, protegida de la luz, y rotúlala con la fecha de preparación.", desc: "Store the solution at 2–8 °C, away from light, and label it with the preparation date." },
];

export default function ResearchPage() {
  return (
    <div className="min-h-screen" style={{ background: "#F5F4F0" }}>
      <PageHero
        eyebrow={<T en="Knowledge Base" es="Base de conocimiento" />}
        title={<T en="Research Center" es="Centro de Investigación" />}
        subtitle={
          <T
            en="Your scientific hub for peptide research — guides and CoAs in one place."
            es="Tu centro científico para la investigación con péptidos: guías y CoA en un solo lugar."
          />
        }
      />

      <div className="max-w-6xl mx-auto px-4 py-12 space-y-16">
        {/* Resources grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {RESOURCES.map((r) => (
            <a
              key={r.title}
              href={r.href}
              className="group p-6 rounded-2xl transition-all duration-300 hover:shadow-[0_4px_24px_rgba(0,0,0,0.08)]"
              style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110"
                style={{ background: "rgba(22,38,74,0.08)", border: "1px solid rgba(22,38,74,0.18)" }}
              >
                <r.icon className="w-6 h-6" style={{ color: "#6B7A8D" }} />
              </div>
              <h3
                className="font-medium text-lg mb-2"
                style={{ fontFamily: "var(--font-heading, sans-serif)", color: "#1D1D1F" }}
              >
                <T en={r.title} es={r.title_es} />
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: "#6E6E73" }}><T en={r.desc} es={r.desc_es} /></p>
            </a>
          ))}
        </div>

        {/* Reconstitution guide */}
        <div
          id="reconstitution"
          className="p-8 rounded-2xl"
          style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
        >
          <h2
            className="text-3xl font-medium mb-6"
            style={{ fontFamily: "var(--font-heading, sans-serif)", color: "#1D1D1F" }}
          >
            <T en="Reconstitution Guide" es="Guía de reconstitución" />
          </h2>
          <div className="space-y-4">
            {RECON_STEPS.map((s) => (
              <div key={s.step} className="flex gap-4">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold text-sm"
                  style={{ background: "rgba(22,38,74,0.1)", color: "#6B7A8D", border: "1px solid rgba(22,38,74,0.2)" }}
                >
                  {s.step}
                </div>
                <div>
                  <p className="font-semibold mb-0.5" style={{ color: "#1D1D1F" }}><T en={s.title} es={s.title_es} /></p>
                  <p className="text-sm" style={{ color: "#6E6E73" }}><T en={s.desc} es={s.desc_es} /></p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Disclaimer */}
        <div
          className="p-6 rounded-2xl text-center"
          style={{ background: "rgba(22,38,74,0.04)", border: "1px solid rgba(22,38,74,0.15)" }}
        >
          <p className="text-sm leading-relaxed max-w-3xl mx-auto" style={{ color: "#16264A" }}>
            <T
              en={<><strong>Disclaimer:</strong> All information in the Aurogen Biotech Research Center is intended exclusively for qualified researchers in controlled laboratory environments. It does not constitute medical advice, diagnosis, or treatment. Peptides sold are not FDA-approved for human use.</>}
              es={<><strong>Aviso legal:</strong> Toda la información del Centro de Investigación de Aurogen Biotech está dirigida exclusivamente a investigadores calificados en entornos de laboratorio controlados. No constituye consejo, diagnóstico ni tratamiento médico. Los péptidos que vendemos no están aprobados por la FDA para uso humano.</>}
            />
          </p>
        </div>
      </div>
    </div>
  );
}
