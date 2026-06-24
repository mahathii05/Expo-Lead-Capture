// app/api/auth/register/route.js
// Exhibitor "Sign up with company profile + booth ID" / Visitor "Self-Register"
// (PDF §2, Steps 1). No OTP — registration is a single form submit, matching
// the "no app download" mobile-web flow described in the brief.
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request) {
  try {
    const { name, email, phone, company, job_title, role = "exhibitor" } =
      await request.json();

    if (!name || !email) {
      return NextResponse.json({ error: "name and email required" }, { status: 400 });
    }

    const supabase = createAdminClient();

    const { data: existing } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ error: "Email already registered" }, { status: 409 });
    }

    const { data: user, error } = await supabase
      .from("users")
      .insert({ name, email, phone: phone ?? null, company: company ?? null, job_title: job_title ?? null, role })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ user });
  } catch (err) {
    console.error("[register]", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
