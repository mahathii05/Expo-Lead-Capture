"use client";
// components/Header.js — uses credit_balance (PDF schema)
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";

export default function Header({ title, backTo }) {
  const { user } = useAuth();
  const router = useRouter();

  return (
    <header className="header">
      <div className="header-left">
        {backTo ? (
          <button className="back-btn" onClick={() => router.push(backTo)}>
            ← Back
          </button>
        ) : null}
        <span className="header-title">{title}</span>
      </div>
      <Link href="/buy-credits" className="credit-badge">
        🪙 <strong>{user?.credit_balance ?? 0}</strong> credits
      </Link>
    </header>
  );
}
