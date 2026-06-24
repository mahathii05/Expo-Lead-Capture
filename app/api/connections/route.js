// app/api/connections/route.js
// Saves a scanned lead into "connections" and deducts 1 credit — PDF §2,
// Exhibitor Journey Steps 5–7: "1 credit deducted per successful scan" →
// "Lead Saved to Connections" → "Credit deducted confirmation shown".
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request) {
  try {
    const {
      scannerUserId,
      scannedUserId = null,
      expoEventId = null,
      notes = "",
      cardPhotoUrl = null,
      captureMethod = "qr_scan",
    } = await request.json();

    if (!scannerUserId) {
      return NextResponse.json({ error: "scannerUserId required" }, { status: 400 });
    }

    const supabase = createAdminClient();

    // Guard: confirm the scanner has at least 1 credit before deducting.
    const { data: scanner, error: scannerErr } = await supabase
      .from("users")
      .select("credit_balance")
      .eq("id", scannerUserId)
      .single();

    if (scannerErr || !scanner) {
      return NextResponse.json({ error: "Scanner not found" }, { status: 404 });
    }
    if (scanner.credit_balance <= 0) {
      return NextResponse.json({ error: "Insufficient credits" }, { status: 402 });
    }

    // 1. Decrement credit_balance
    const newBalance = scanner.credit_balance - 1;
    const { error: updateErr } = await supabase
      .from("users")
      .update({ credit_balance: newBalance })
      .eq("id", scannerUserId);
    if (updateErr) throw updateErr;

    // 2. Record the ledger entry
    const { error: txnErr } = await supabase.from("credit_transactions").insert({
      user_id:        scannerUserId,
      expo_event_id:  expoEventId,
      amount:         -1,
      type:           "deduct",
      status:         "success",
      balance_after:  newBalance,
    });
    if (txnErr) throw txnErr;

    // 3. Save the connection (the lead)
    const { data: connection, error: connErr } = await supabase
      .from("connections")
      .insert({
        scanner_user_id: scannerUserId,
        scanned_user_id: scannedUserId,
        expo_event_id:   expoEventId,
        notes,
        card_photo_url:  cardPhotoUrl,
        capture_method:  captureMethod,
        credit_cost:     1,
        exported:        false,
      })
      .select()
      .single();
    if (connErr) throw connErr;

    return NextResponse.json({ connection, newBalance });
  } catch (err) {
    console.error("[connections]", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
