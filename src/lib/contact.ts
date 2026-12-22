/** Business contact details shown on the site (footer, contact page, policies). */
export const CONTACT = {
  company: "Aurogen Biotech LLC",
  street: "8 The Green, Suite B",
  city: "Dover, DE 19901",
  phone: "(302) 612-1406",
  phoneHref: "+13026121406",
  email: "support@aurogenbio.com",
};

/** Social profiles shown as icons in the footer. An empty link hides that icon. */
/** label: text on the button; leave it out to show the @handle taken from the link. */
export const SOCIAL: { name: "Instagram" | "TikTok" | "Facebook"; href: string; label?: string }[] = [
  { name: "Instagram", href: "https://www.instagram.com/aurogenbiotech/" },
  { name: "TikTok", href: "https://www.tiktok.com/@aurogenbiotech" },
  { name: "Facebook", href: "" },
];
