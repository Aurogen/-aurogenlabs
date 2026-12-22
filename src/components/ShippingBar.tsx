"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Truck, Tag, Snowflake } from "lucide-react";
import { isHolidaySeason } from "@/lib/season";
import { useLanguage } from "@/context/LanguageContext";
import { FREE_SHIPPING_MIN } from "@/lib/shipping";
import { FIRST_ORDER_PCT } from "@/lib/promos";

/**
 * Thin bar above the header on every page: discounts and free shipping.
 * Wide screens show everything in one line; phones rotate the messages.
 */
const noSubscribe = () => () => {};

export default function ShippingBar() {
  const { t } = useLanguage();
  // Read in the visitor's browser (false while pre-rendering): pages are built ahead of time, so the date can't be baked in.
  const holiday = useSyncExternalStore(noSubscribe, () => isHolidaySeason(), () => false);
  const greeting = { icon: Snowflake, text: t("Happy Holidays from Aurogen", "Felices fiestas de parte de Aurogen") };
  const messages = [
    ...(holiday ? [greeting] : []),
    { icon: Tag, text: t(`${FIRST_ORDER_PCT}% off your first order`, `${FIRST_ORDER_PCT}% de descuento en tu primera compra`) },
    { icon: Truck, text: t(`Free UPS shipping on $${FREE_SHIPPING_MIN}+`, `Envío gratis por UPS desde $${FREE_SHIPPING_MIN}`) },
  ];
  const [i, setI] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const id = setInterval(() => setI((n) => (n + 1) % messages.length), 4000);
    return () => clearInterval(id);
  }, [messages.length]);
  const cur = messages[i % messages.length];
  const Cur = cur.icon;

  return (
    <div
      className="relative w-full text-center text-[12px] sm:text-[13px] py-2 px-4"
      style={{ background: "#16264A", color: "#FFFFFF", ...(holiday ? { paddingBottom: 11 } : {}) }}
    >
      {/* phones: one message at a time */}
      <p className="md:hidden" aria-live="polite">
        <Cur className="inline-block w-3.5 h-3.5 mr-1.5 -mt-0.5" aria-hidden="true" />
        {cur.text}
      </p>
      {/* wide screens: all at once */}
      <p className="hidden md:block">
        {messages.map((m, k) => (
          <span key={k}>
            {k > 0 && <span className="mx-3 opacity-40">|</span>}
            <m.icon className="inline-block w-3.5 h-3.5 mr-1.5 -mt-0.5" aria-hidden="true" />
            {m.text}
          </span>
        ))}
        <span className="mx-3 opacity-40">|</span>
        {t("One discount per order", "Un descuento por compra")}
      </p>
      {/* festive string of lights along the bottom edge during the holidays */}
      {holiday && (
        <span
          aria-hidden="true"
          className="absolute left-0 right-0 bottom-0 h-[3px]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(90deg, #C8102E 0 14px, transparent 14px 22px, #E8C15A 22px 36px, transparent 36px 44px, #1F7A4D 44px 58px, transparent 58px 66px)",
          }}
        />
      )}
    </div>
  );
}
