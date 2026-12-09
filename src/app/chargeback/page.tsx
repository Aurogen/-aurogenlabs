import type { Metadata } from "next";
import Link from "next/link";
import T from "@/components/T";
import PageHero from "@/components/PageHero";
import { CONTACT } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Chargeback Policy",
  description: "Aurogen chargeback policy: how to resolve billing issues with us before disputing a charge with your card issuer.",
};

const SECTIONS = [
  {
    title: "1. Contact Us First",
    title_es: "1. Contáctanos primero",
    body: `If you have a problem with a charge or an order, contact us before filing a dispute with your bank or card issuer. Email ${CONTACT.email} or call ${CONTACT.phone} with your order number. We respond within 1–2 business days and most issues are resolved directly.`,
    body_es: `Si tienes un problema con un cargo o un pedido, contáctanos antes de abrir una disputa con tu banco o emisor de tarjeta. Escribe a ${CONTACT.email} o llama al ${CONTACT.phone} con tu número de pedido. Respondemos en 1–2 días hábiles y la mayoría de los casos se resuelven directamente.`,
  },
  {
    title: "2. Eligible Claims",
    title_es: "2. Reclamos elegibles",
    body: "Damaged shipments, wrong items, and orders not delivered are handled under our Refund Policy and Shipping & Returns Policy. Please follow the claim process described there.",
    body_es: "Los envíos dañados, los productos equivocados y los pedidos no entregados se gestionan según nuestra Política de Reembolso y nuestra Política de Envíos y Devoluciones. Sigue el proceso de reclamo descrito allí.",
  },
  {
    title: "3. Disputed Charges",
    title_es: "3. Cargos disputados",
    body: "If a chargeback is filed, we will respond to the card issuer with the order records we hold, including the account used to place the order, the research-use acknowledgment accepted at checkout, payment details, and carrier tracking and delivery confirmation.",
    body_es: "Si se presenta un contracargo, responderemos al emisor de la tarjeta con los registros del pedido que tenemos, incluida la cuenta usada para hacer el pedido, la declaración de uso en investigación aceptada en el checkout, los datos del pago y el rastreo y la confirmación de entrega del transportista.",
  },
  {
    title: "4. Account Status",
    title_es: "4. Estado de la cuenta",
    body: "While a chargeback is open, we may place the associated account on hold and decline new orders until the dispute is resolved.",
    body_es: "Mientras un contracargo esté abierto, podemos suspender la cuenta asociada y rechazar nuevos pedidos hasta que se resuelva la disputa.",
  },
];

export default function ChargebackPage() {
  return (
    <div className="min-h-screen" style={{ background: "#F5F4F0" }}>
      <PageHero
        eyebrow={<T en="Policies" es="Políticas" />}
        title={<T en="Chargeback Policy" es="Política de Contracargos" />}
      />
      <div className="max-w-3xl mx-auto px-4 pt-12 pb-16 space-y-6">
        {SECTIONS.map((s) => (
          <div
            key={s.title}
            className="p-5 rounded-2xl text-sm leading-relaxed"
            style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)", color: "#6E6E73" }}
          >
            <h2 className="font-semibold text-base mb-2" style={{ color: "#1D1D1F" }}>
              <T en={s.title} es={s.title_es} />
            </h2>
            <p><T en={s.body} es={s.body_es} /></p>
          </div>
        ))}
        <p className="text-sm" style={{ color: "#6E6E73" }}>
          <T en="See also:" es="Ver también:" />{" "}
          <Link href="/refund" className="underline"><T en="Refund Policy" es="Política de reembolso" /></Link>
          {" · "}
          <Link href="/shipping#returns" className="underline"><T en="Returns" es="Devoluciones" /></Link>
          {" · "}
          <Link href="/terms" className="underline"><T en="Terms" es="Términos" /></Link>
        </p>
      </div>
    </div>
  );
}
