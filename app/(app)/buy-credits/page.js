"use client";
// app/(app)/buy-credits/page.js — Updated to PDF credit packs: 50 / 150 / 500
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import Header from "@/components/Header";

const CREDIT_PACKAGES = [
  { id: "pack_50",  label: "Starter", credits: 50,  price: 499,  priceDisplay: "₹499"  },
  { id: "pack_150", label: "Growth",  credits: 150, price: 999,  priceDisplay: "₹999"  },
  { id: "pack_500", label: "Pro",     credits: 500, price: 2499, priceDisplay: "₹2499" },
];

export default function BuyCreditsPage() {
  const { user, updateCredits } = useAuth();
  const router = useRouter();
  const [selected, setSelected] = useState(CREDIT_PACKAGES[0]);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");

  const loadRazorpay = () =>
    new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.onload  = () => resolve(true);
      s.onerror = () => resolve(false);
      document.body.appendChild(s);
    });

  const handleBuy = async () => {
    setError("");
    setLoading(true);
    try {
      const orderRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId: selected.id, userId: user.id }),
      });
      if (!orderRes.ok) throw new Error("Order creation failed");
      const { orderId } = await orderRes.json();

      const loaded = await loadRazorpay();
      if (!loaded) throw new Error("Razorpay SDK failed to load");

      const options = {
        key:         process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount:      selected.price * 100, // paise
        currency:    "INR",
        name:        "Expo Lead Capture",
        description: `${selected.credits} Credits — ${selected.label} Pack`,
        order_id:    orderId,
        handler: async (response) => { await verifyPayment(response); },
        prefill:  { name: user.name, email: user.email },
        theme:    { color: "#185FA5" },
        modal:    { ondismiss: () => setLoading(false) },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (resp) => {
        setError(`Payment failed: ${resp.error.description}`);
        setLoading(false);
      });
      rzp.open();
    } catch (err) {
      setError(err.message || "Something went wrong. Try again.");
      setLoading(false);
    }
  };

  // Per PDF §5: the webhook is the sole authoritative path that updates
  // credit_balance. This callback just confirms the signature and shows a
  // "payment confirmed" toast — the actual balance bump arrives moments
  // later via the Supabase Realtime subscription in useAuth (PDF §5, Step 7).
  const verifyPayment = async ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) => {
    try {
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature,
          userId: user.id,
        }),
      });
      if (!res.ok) throw new Error("Payment verification failed");
      const { creditsApplied, creditBalance } = await res.json();
      if (creditsApplied && creditBalance !== null) {
        updateCredits(creditBalance);
      }
      router.push(`/dashboard?toast=${encodeURIComponent(`Payment confirmed! ${selected.credits} credits on the way 🎉`)}`);
    } catch {
      setError("Payment received but verification failed. Contact support.");
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <Header title="Buy Credits" backTo="/dashboard" />

      <p className="buy-current">
        Current balance: <strong>{user?.credit_balance ?? 0} credits</strong>
      </p>

      <div className="section-label" style={{ padding: "0 1.25rem", marginTop: "0.5rem" }}>
        Choose a pack
      </div>

      <div className="packages-list">
        {CREDIT_PACKAGES.map((pkg) => (
          <div
            key={pkg.id}
            className={`package-card ${selected.id === pkg.id ? "package-card--selected" : ""}`}
            onClick={() => setSelected(pkg)}
          >
            <div className="package-info">
              <p className="package-label">{pkg.label}</p>
              <p className="package-credits">{pkg.credits} credits</p>
            </div>
            <p className="package-price">{pkg.priceDisplay}</p>
          </div>
        ))}
      </div>

      {error && <p className="alert alert-error">{error}</p>}

      <button className="btn btn-primary btn-lg" onClick={handleBuy} disabled={loading}>
        {loading
          ? "Opening payment…"
          : `Pay ${selected.priceDisplay} for ${selected.credits} credits`}
      </button>

      <p className="razorpay-note">🔒 Secured by Razorpay · Test mode active</p>
    </div>
  );
}
