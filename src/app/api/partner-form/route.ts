import { NextResponse } from "next/server";
import { loadPartnerForm } from "@/lib/partner-form-server";
import { withFixedQuestions } from "@/lib/partner-form";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ form: withFixedQuestions(await loadPartnerForm()) });
}
