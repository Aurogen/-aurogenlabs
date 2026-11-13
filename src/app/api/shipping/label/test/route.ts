import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { buyUpsLabel, LabelError } from "@/lib/shippo";

/**
 * Admin: print a sample UPS label to check the printer and the setup. Touches no order and
 * emails no one. Only runs with a Shippo test token, so it can never be charged.
 */
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!process.env.SHIPPO_API_KEY?.startsWith("shippo_test_")) {
    return NextResponse.json(
      { error: "Test labels only work with a Shippo test token (shippo_test_…); with a live token every label is charged." },
      { status: 400 },
    );
  }
  const body = await req.json().catch(() => ({}));
  const overnight = body?.service === "overnight";
  try {
    const label = await buyUpsLabel({
      id: "TEST-LABEL",
      name: "Test Customer",
      email: "test@example.com",
      // A real, deliverable US address so UPS returns rates in test mode.
      to: { street1: "1600 Amphitheatre Pkwy", city: "Mountain View", state: "CA", zip: "94043" },
      shippingMethod: overnight ? "overnight" : "standard",
    });
    return NextResponse.json(label);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message, code: err instanceof LabelError ? err.code : undefined }, { status: 400 });
  }
}
