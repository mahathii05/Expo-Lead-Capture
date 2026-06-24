// app/api/auth/login/route.js
// Returning users sign in with just their registered email — there is no
// password or OTP step in the PDF spec; the app is designed to be a fast,
// no-install flow for the expo floor.
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request) {
  try {
    const { email } = await request.json();
    if (!email) {
      return NextResponse.json({ error: "email required" }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: user, error } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .maybeSingle();

    if (error || !user) {
      return NextResponse.json({ error: "No account found for this email" }, { status: 404 });
    }

    return NextResponse.json({ user });
  } catch (err) {
    console.error("[login]", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
