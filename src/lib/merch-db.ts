import { getServiceClient } from "./supabase-server";
import { MERCH_PREVIEW, type MerchPreview } from "@/data/coming-soon";

/**
 * Merch shown in the "coming soon" section. Read from the `merch_items` table so it can be
 * edited in Supabase; falls back to the built-in list until that table exists.
 */
export async function fetchMerch(): Promise<MerchPreview[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return MERCH_PREVIEW;
  try {
    const { data, error } = await getServiceClient()
      .from("merch_items")
      .select("slug, name, detail, detail_es, image")
      .eq("visible", true)
      .order("sort_order", { ascending: true });
    if (error || !data || data.length === 0) return MERCH_PREVIEW;
    return data.map((r) => ({
      slug: r.slug,
      name: r.name,
      detail: r.detail ?? "",
      detail_es: r.detail_es ?? r.detail ?? "",
      image: r.image,
    }));
  } catch {
    return MERCH_PREVIEW;
  }
}
