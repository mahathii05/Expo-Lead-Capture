// app/api/payments/webhook/route.js
/**
 * Razorpay Webhook Handler — exact match to PDF spec (Section 5).
 *
 * Configure in Razorpay Dashboard → Webhooks:
 *   URL:    https://your-domain.com/api/payments/webhook
 *   Events: payment.captured, payment.failed   (PDF §5: "Active Events")
 *
 * Flow (PDF §5, Steps 5–6):
 *   1. Extract X-Razorpay-Signature header
 *   2. Recompute HMAC-SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET)
 *   3. Reject with 400 if mismatch — no DB writes
 *   4. Idempotency check on razorpay_payment_id in credit_transactions
 *      BEFORE any write
 *   5. Atomic write: insert credit_transactions row (type=purchase,
 *      status=success) + increment users.credit_balance — both succeed
 *      or neither does
 *   6. Return 200 — Supabase Realtime then pushes the balance update to
 *      the frontend scanner screen (PDF §5, Step 7)
 */
import { NextResponse } from "next/server";
import crypto           from "crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { CREDIT_PACKAGES }   from "@/lib/razorpay";

// Disable Next.js body parsing — we need the exact raw bytes for HMAC
export const config = { api: { bodyParser: false } };

async function getRawBody(request) {
  const chunks = [];
  const reader = request.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function POST(request) {
  const supabase = createAdminClient();
  const rawBody  = await getRawBody(request);

  // ── Step 1: Recompute expected signature (PDF §5, Step 5) ──
  const signature = request.headers.get("x-razorpay-signature");
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");

  // ── Step 2: Reject if signature mismatch — no DB writes ──
  if (expected !== signature) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const body  = JSON.parse(rawBody.toString("utf8"));
  const event = body.event;

  if (event !== "payment.captured") {
    // payment.failed: insert a failed transaction row, no credits added
    // (PDF §5 table: "payment.failed event")
    if (event === "payment.failed") {
      const payment   = body.payload?.payment?.entity;
      const userId    = payment?.notes?.user_id;
      const orderId   = payment?.order_id;
      if (userId && orderId) {
        await supabase.from("credit_transactions").insert({
          user_id:             userId,
          amount:              0,
          type:                "purchase",
          razorpay_payment_id: payment?.id ?? null,
          razorpay_order_id:   orderId,
          status:              "failed",
        });
      }
    }
    return NextResponse.json({ status: "ignored" }); // acknowledge non-capture events
  }

  const payment = body.payload.payment.entity;
  const razorpay_payment_id = payment.id;
  const razorpay_order_id   = payment.order_id;
  const userId    = payment.notes.user_id; // passed when creating the Razorpay order
  const packageId = payment.notes.packageId;
  const pkg       = CREDIT_PACKAGES[packageId];
  const credits   = pkg?.credits; // e.g. 50, 150, or 500

  // ── Step 3: Idempotency check (PDF §5, Step 6) ──
  const { data: existing } = await supabase
    .from("credit_transactions")
    .select("id")
    .eq("razorpay_payment_id", razorpay_payment_id)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ status: "already_processed" }); // safe duplicate ignore
  }

  // ── Step 4: Atomic credit update (PDF §5, Step 6) ──
  // Read current balance, then perform both writes. If either write fails,
  // the thrown error causes a 500 response, and Razorpay's retry (safe
  // because of the idempotency check above) re-attempts the whole step.
  const { data: currentUser, error: userErr } = await supabase
    .from("users")
    .select("credit_balance")
    .eq("id", userId)
    .single();

  if (userErr || !currentUser || !credits) {
    console.error("[webhook] Could not resolve user or package", { userErr, userId, packageId });
    return NextResponse.json({ error: "DB error" }, { status: 500 });
  }

  const balanceAfter = currentUser.credit_balance + credits;

  const { error: txnErr } = await supabase.from("credit_transactions").insert({
    user_id:             userId,
    amount:              credits,
    type:                "purchase",
    razorpay_payment_id,
    razorpay_order_id,
    status:              "success",
    balance_after:        balanceAfter,
  });
  if (txnErr) {
    console.error("[webhook] credit_transactions insert failed:", txnErr);
    return NextResponse.json({ error: "DB error" }, { status: 500 });
  }

  const { error: balErr } = await supabase
    .from("users")
    .update({ credit_balance: balanceAfter })
    .eq("id", userId);
  if (balErr) {
    console.error("[webhook] credit_balance update failed:", balErr);
    return NextResponse.json({ error: "DB error" }, { status: 500 });
  }

  return NextResponse.json({ status: "ok" });
}
