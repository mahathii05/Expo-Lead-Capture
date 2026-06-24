// lib/razorpay.js
import Razorpay from "razorpay";

export const razorpay = new Razorpay({
  key_id:     process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// Credit packs as per PDF spec: 50 / 150 / 500 credits
export const CREDIT_PACKAGES = {
  pack_50:  { credits: 50,  price: 49900,  label: "Starter" }, // ₹499 in paise
  pack_150: { credits: 150, price: 99900,  label: "Growth"  }, // ₹999
  pack_500: { credits: 500, price: 249900, label: "Pro"     }, // ₹2499
};
