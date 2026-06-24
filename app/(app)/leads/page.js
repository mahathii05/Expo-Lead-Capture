"use client";
// app/(app)/leads/page.js — updated to link Export CSV to /export page (Section D)
import { useRouter } from "next/navigation";
import { useLeads } from "@/hooks/useLeads";
import Header from "@/components/Header";

const getInitials = (name = "") =>
  name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);

const formatTime = (iso) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "2-digit", month: "short",
    hour: "2-digit", minute: "2-digit",
  });

export default function LeadsPage() {
  const { leads, loadingLeads } = useLeads();
  const router = useRouter();

  const unexported = leads.filter((l) => !l.exported).length;

  return (
    <div className="page">
      <Header title="Leads" backTo="/dashboard" />

      <div className="leads-toolbar">
        <span className="leads-count">
          {leads.length} leads · {unexported} new
        </span>
        <button
          className="btn btn-outline btn-sm"
          onClick={() => router.push("/export")}
          disabled={leads.length === 0}
        >
          ⬇ Export CSV
        </button>
      </div>

      {loadingLeads ? (
        <div className="empty-state"><p>Loading…</p></div>
      ) : leads.length === 0 ? (
        <div className="empty-state">
          <p className="empty-icon">📋</p>
          <p className="empty-text">No leads yet.</p>
          <p className="empty-sub">Scan a visitor&apos;s QR code to capture your first lead.</p>
          <button className="btn btn-primary" onClick={() => router.push("/scanner")}>
            Start Scanning
          </button>
        </div>
      ) : (
        <ul className="lead-list">
          {leads.map((lead) => (
            <li
              key={lead.id}
              className={`lead-item ${!lead.exported ? "lead-item--new" : ""}`}
              onClick={() => router.push(`/leads/${lead.id}`)}
            >
              <div className="lead-avatar">{getInitials(lead.scanned_user?.name)}</div>
              <div className="lead-info">
                <p className="lead-name">{lead.scanned_user?.name || "Unknown"}</p>
                <p className="lead-meta">
                  {lead.scanned_user?.job_title} · {lead.scanned_user?.company}
                </p>
                {lead.notes && (
                  <span className="lead-note-tag">📝 {lead.notes}</span>
                )}
              </div>
              <div className="lead-time-col">
                <div className="lead-time">{formatTime(lead.timestamp)}</div>
                {!lead.exported && <span className="lead-new-dot" />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
