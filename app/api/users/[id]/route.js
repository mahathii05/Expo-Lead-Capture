// app/api/users/[id]/route.js
// Fetches a visitor profile by qr_code_token (scanned from QR) or by user id.
// Used by the scanner screen to resolve a QR code into contact details.
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(request, { params }) {
  try {
    const { id } = params;
    const supabase = createAdminClient();

    // Try qr_code_token first (the value encoded in the visitor's personal QR)
    let { data, error } = await supabase
      .from("users")
      .select("id, name, email, phone, company, job_title, role, qr_code_token")
      .eq("qr_code_token", id)
      .maybeSingle();

    // Fallback: try by UUID
    if (!data) {
      ({ data, error } = await supabase
        .from("users")
        .select("id, name, email, phone, company, job_title, role, qr_code_token")
        .eq("id", id)
        .maybeSingle());
    }

    if (error || !data) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[users/id]", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
