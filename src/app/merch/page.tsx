import type { Metadata } from "next";
import { MerchComingSoon } from "@/components/ComingSoonSections";

export const metadata: Metadata = {
  title: "Merch — Coming Soon",
  description: "Aurogen tees and hoodies are on the way. Join the list to hear when the first drop launches.",
};

// Merch comes from Supabase, so read it on each request.
export const dynamic = "force-dynamic";

export default function MerchPage() {
  return <MerchComingSoon standalone />;
}
