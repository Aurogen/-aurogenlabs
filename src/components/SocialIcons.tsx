import { SOCIAL } from "@/lib/contact";
import T from "./T";

const BRAND_BG: Record<string, string> = {
  Instagram: "linear-gradient(45deg, #F58529 0%, #DD2A7B 45%, #8134AF 75%, #515BD4 100%)",
  TikTok: "#000000",  // ringed so it stands out on the dark footer
  Facebook: "#1877F2",
};

const PATHS: Record<string, string> = {
  Instagram:
    "M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 1.8c-3.1 0-3.5 0-4.7.1-1.1.1-1.7.2-2.1.4-.5.2-.9.4-1.3.8-.4.4-.6.8-.8 1.3-.2.4-.3 1-.4 2.1C2.6 9.9 2.6 10.3 2.6 12s0 2.1.1 3.3c.1 1.1.2 1.7.4 2.1.2.5.4.9.8 1.3.4.4.8.6 1.3.8.4.2 1 .3 2.1.4 1.2.1 1.6.1 4.7.1s3.5 0 4.7-.1c1.1-.1 1.7-.2 2.1-.4.5-.2.9-.4 1.3-.8.4-.4.6-.8.8-1.3.2-.4.3-1 .4-2.1.1-1.2.1-1.6.1-4.7s0-3.5-.1-4.7c-.1-1.1-.2-1.7-.4-2.1-.2-.5-.4-.9-.8-1.3-.4-.4-.8-.6-1.3-.8-.4-.2-1-.3-2.1-.4C15.5 4 15.1 4 12 4zm0 3.1a4.9 4.9 0 110 9.8 4.9 4.9 0 010-9.8zm0 8.1a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4zm5.1-8.3a1.1 1.1 0 110-2.3 1.1 1.1 0 010 2.3z",
  TikTok:
    "M16.6 2h-3.3v13.2a2.9 2.9 0 11-2.9-2.9c.3 0 .6 0 .9.1V9a6.3 6.3 0 105.3 6.2V8.6a7.9 7.9 0 004.4 1.4V6.7a4.5 4.5 0 01-4.4-4.7z",
  Facebook:
    "M22 12a10 10 0 10-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7A10 10 0 0022 12z",
};

/** "@handle" from a profile URL, e.g. https://www.instagram.com/aurogenbiotech/ → @aurogenbiotech. */
function handle(href: string) {
  const last = href.replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").pop() ?? "";
  return last ? (last.startsWith("@") ? last : `@${last}`) : "";
}

/** Social profiles for the footer, shown as pills with the icon and the handle; profiles without a link are left out. */
export default function SocialIcons() {
  const links = SOCIAL.filter((s) => s.href);
  if (links.length === 0) return null;
  return (
    <div className="mt-6">
      <h4 className="text-white font-bold text-xs tracking-widest mb-3 uppercase">
        <T en="Follow us" es="Síguenos" />
      </h4>
      <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
        {links.map((s) => (
          <a
            key={s.name}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${s.name} ${s.label ?? handle(s.href)}`}
            className="group inline-flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full text-sm transition-all duration-200 hover:-translate-y-0.5"
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "#E5E5EA" }}
          >
            <span
              className="w-8 h-8 rounded-full flex items-center justify-center text-white transition-transform duration-200 group-hover:scale-105"
              style={{ background: BRAND_BG[s.name], boxShadow: s.name === "TikTok" ? "inset 0 0 0 1px rgba(255,255,255,0.25)" : undefined }}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                <path d={PATHS[s.name]} />
              </svg>
            </span>
            <span className="font-medium group-hover:text-white">{s.label ?? handle(s.href)}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
