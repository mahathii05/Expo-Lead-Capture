"use client";
// app/(app)/dashboard/page.js — updated to include Export shortcut (Section D)
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useLeads } from "@/hooks/useLeads";
import Header from "@/components/Header";

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const { leads }        = useLeads();
  const router           = useRouter();
  const params           = useSearchParams();
  const [toast, setToast] = useState("");

  useEffect(() => {
    const msg = params.get("toast");
    if (msg) {
      setToast(decodeURIComponent(msg));
      setTimeout(() => setToast(""), 3500);
      router.replace("/dashboard");
    }
  }, [params, router]);

  const unexported = leads.filter((l) => !l.exported).length;

  return (
    <div className="page">
      <Header title="Dashboard" />

      <div className="dashboard-welcome">
        <p className="welcome-name">Hi, {user?.name?.split(" ")[0]} 👋</p>
        <p className="welcome-sub">
          {[user?.job_title, user?.company].filter(Boolean).join(" · ")}
        </p>
        {user?.role && (
          <span className={`role-badge role-badge--${user.role}`}>{user.role}</span>
        )}
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <p className="stat-label">Leads captured</p>
          <p className="stat-value">{leads.length}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label">Credits left</p>
          <p className="stat-value" style={{ color: (user?.credit_balance ?? 0) === 0 ? "var(--red)" : undefined }}>
            {user?.credit_balance ?? 0}
          </p>
        </div>
        <div className="stat-card">
          <p className="stat-label">Not exported</p>
          <p className="stat-value" style={{ color: unexported > 0 ? "var(--teal)" : undefined }}>
            {unexported}
          </p>
        </div>
        <div className="stat-card">
          <p className="stat-label">Exported</p>
          <p className="stat-value">{leads.length - unexported}</p>
        </div>
      </div>

      <div className="dashboard-actions">
        <button className="btn btn-primary btn-lg" onClick={() => router.push("/scanner")}>
          📷 Scan QR Code
        </button>
        <button className="btn btn-outline" onClick={() => router.push("/leads")}>
          📋 All Leads ({leads.length})
        </button>
        <button className="btn btn-outline" onClick={() => router.push("/my-qr")}>
          🪪 My QR Code
        </button>
        <button className="btn btn-outline" onClick={() => router.push("/export")}>
          ⬇ Export Leads{unexported > 0 ? ` (${unexported} new)` : ""}
        </button>
        <button className="btn btn-outline" onClick={() => router.push("/buy-credits")}>
          🪙 Buy Credits
        </button>
      </div>

      {(user?.credit_balance ?? 0) === 0 && (
        <div className="dash-credit-warn">
          <p>⚠ You have no credits. Buy credits to start scanning.</p>
          <button className="btn btn-primary btn-sm" onClick={() => router.push("/buy-credits")} style={{ margin: 0 }}>
            Buy Credits
          </button>
        </div>
      )}

      <button className="btn btn-ghost btn-sm logout-btn" onClick={logout}>
        Sign out
      </button>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
