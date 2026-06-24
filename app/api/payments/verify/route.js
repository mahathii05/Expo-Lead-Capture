// app/api/payments/verify/route.js
// Frontend callback verification (PDF §5, Step 3): "The frontend sends these
// three values to our backend for verification before trusting any success
// state." This route ONLY verifies the signature and reports status — it
// does NOT update credits. Per PDF §5, the webhook (POST
// /api/payments/webhook) is the sole authoritative, server-to-server path
// that updates credit_balance. This route exists purely so the frontend can
// show "payment confirmed" UI immediately, without waiting on the webhook.
import { NextResponse }  from "next/server";
import crypto            from "crypto";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request) {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      userId,
    } = await request.json();

    // Verify HMAC signature of order_id|payment_id (Razorpay's documented
    // checkout-callback verification scheme).
    const body     = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest("hex");

    if (expected !== razorpay_signature) {
      return NextResponse.json({ error: "Signature mismatch" }, { status: 400 });
    }

    // Report whether the webhook has already applied the credits for this
    // payment, so the frontend knows whether to keep polling / wait on
    // Supabase Realtime, or show the new balance right away.
    const supabase = createAdminClient();
    const { data: txn } = await supabase
      .from("credit_transactions")
      .select("status")
      .eq("razorpay_payment_id", razorpay_payment_id)
      .eq("status", "success")
      .maybeSingle();

    const { data: user } = await supabase
      .from("users")
      .select("credit_balance")
      .eq("id", userId)
      .single();

    return NextResponse.json({
      verified: true,
      creditsApplied: !!txn,
      creditBalance: user?.credit_balance ?? null,
    });
  } catch (err) {
    console.error("[verify-payment]", err);
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}
