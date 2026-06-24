// app/api/payments/create-order/route.js
import { NextResponse } from "next/server";
import { razorpay, CREDIT_PACKAGES } from "@/lib/razorpay";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request) {
  try {
    const { packageId, userId, currency = "INR" } = await request.json();

    const pkg = CREDIT_PACKAGES[packageId];
    if (!pkg) return NextResponse.json({ error: "Invalid package" }, { status: 400 });

    // Create order with Razorpay
    // Pack user_id + packageId into notes so the webhook can credit the right user
    const order = await razorpay.orders.create({
      amount:   pkg.price,
      currency,
      receipt: `rcpt_${Date.now()}`,
      notes:    { user_id: userId, packageId },
    });

    // Insert a pending credit_transaction row (status=pending until webhook fires)
    const supabase = createAdminClient();
    await supabase.from("credit_transactions").insert({
      user_id:            userId,
      amount:             pkg.credits,
      type:               "purchase",
      razorpay_order_id:  order.id,
      status:             "pending",
    });

    return NextResponse.json({ orderId: order.id });
  } catch (err) {
    console.error("[create-order]", err);
    return NextResponse.json({ error: "Order creation failed" }, { status: 500 });
  }
}
