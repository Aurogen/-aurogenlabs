import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Get in touch with the Aurogen Biotech team. Order support, product questions, research inquiries — we respond within 1–2 business days.",
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
