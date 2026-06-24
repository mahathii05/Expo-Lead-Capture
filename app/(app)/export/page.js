"use client";
// app/(app)/export/page.js — Section D: Lead Export (Task 14 §D)
// Single-click CSV download of all captured leads, directly to the device.
// Uses the exportLeadsToCSV helper which formats all connections table fields.
// Also supports per-event scoping and marks leads as exported in the DB.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLeads } from "@/hooks/useLeads";
import { useAuth } from "@/hooks/useAuth";
import Header from "@/components/Header";
import { exportLeadsToCSV } from "@/lib/exportCSV";

const formatTime = (iso) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "2-digit", month: "short",
    hour: "2-digit", minute: "2-digit",
  });

const getInitials = (name = "") =>
  name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);

export default function ExportPage() {
  const { user }    = useAuth();
  const { leads, loadingLeads, markExported } = useLeads();
  const router      = useRouter();
  const [exporting, setExporting] = useState(false);
  const [done, setDone]           = useState(false);
  const [filter, setFilter]       = useState("all"); // "all" | "new"

  const filteredLeads =
    filter === "new" ? leads.filter((l) => !l.exported) : leads;

  const handleExport = async () => {
    if (!filteredLeads.length) return;
    setExporting(true);
    try {
      exportLeadsToCSV(filteredLeads);
      await markExported();
      setDone(true);
      setTimeout(() => setDone(false), 3000);
    } catch (err) {
      console.error("Export failed:", err);
    } finally {
      setExporting(false);
    }
  };

  const unexported = leads.filter((l) => !l.exported).length;

  return (
    <div className="page">
      <Header title="Export Leads" backTo="/dashboard" />

      {/* Summary cards */}
      <div className="export-stats">
        <div className="export-stat">
          <p className="export-stat-num">{leads.length}</p>
          <p className="export-stat-label">Total leads</p>
        </div>
        <div className="export-stat">
          <p className="export-stat-num export-stat-num--new">{unexported}</p>
          <p className="export-stat-label">Not yet exported</p>
        </div>
        <div className="export-stat">
          <p className="export-stat-num">{leads.length - unexported}</p>
          <p className="export-stat-label">Previously exported</p>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="export-filter-row">
        <button
          className={`export-filter-btn ${filter === "all" ? "export-filter-btn--active" : ""}`}
          onClick={() => setFilter("all")}
        >
          All ({leads.length})
        </button>
        <button
          className={`export-filter-btn ${filter === "new" ? "export-filter-btn--active" : ""}`}
          onClick={() => setFilter("new")}
        >
          New only ({unexported})
        </button>
      </div>

      {/* CTA */}
      <div style={{ padding: "0 1.25rem 1rem" }}>
        <button
          className="btn btn-primary btn-lg"
          onClick={handleExport}
          disabled={exporting || filteredLeads.length === 0}
          style={{ width: "100%", margin: 0 }}
        >
          {done
            ? "✓ Download started!"
            : exporting
            ? "Preparing CSV…"
            : `⬇ Download ${filteredLeads.length} lead${filteredLeads.length !== 1 ? "s" : ""} as CSV`}
        </button>
        {done && (
          <p className="export-success-note">
            ✓ Leads marked as exported. Download will appear in your device's Downloads folder.
          </p>
        )}
      </div>

      {/* File format info */}
      <div className="export-info-card">
        <p className="export-info-title">What's included in the CSV</p>
        <ul className="export-info-list">
          <li>Name, Email, Phone</li>
          <li>Company, Job Title</li>
          <li>Your notes on each lead</li>
          <li>Scan timestamp &amp; capture method</li>
          <li>Export status</li>
        </ul>
        <p className="export-info-note">
          The file is CRM-ready — importable directly into HubSpot, Salesforce, or Google Sheets.
        </p>
      </div>

      {/* Preview list */}
      {loadingLeads ? (
        <div className="empty-state" style={{ flex: "none", padding: "2rem" }}>
          <p>Loading leads…</p>
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="empty-state" style={{ flex: "none", padding: "2rem" }}>
          <p className="empty-icon">📋</p>
          <p className="empty-text">
            {filter === "new" ? "No new leads to export." : "No leads captured yet."}
          </p>
          {filter === "new" && leads.length > 0 && (
            <p className="empty-sub">Switch to "All" to re-export previously exported leads.</p>
          )}
          {leads.length === 0 && (
            <button className="btn btn-primary" onClick={() => router.push("/scanner")}>
              Start Scanning
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="section-label" style={{ paddingTop: "0.5rem" }}>Preview ({filteredLeads.length})</p>
          <ul className="lead-list">
            {filteredLeads.slice(0, 25).map((lead) => (
              <li key={lead.id} className={`lead-item ${!lead.exported ? "lead-item--new" : ""}`}>
                <div className="lead-avatar">{getInitials(lead.scanned_user?.name)}</div>
                <div className="lead-info">
                  <p className="lead-name">{lead.scanned_user?.name || "Unknown"}</p>
                  <p className="lead-meta">
                    {lead.scanned_user?.company} · {formatTime(lead.timestamp)}
                  </p>
                  {lead.notes && <span className="lead-note-tag">📝 {lead.notes}</span>}
                </div>
                <div className="lead-time-col">
                  {!lead.exported && <span className="lead-new-dot" />}
                </div>
              </li>
            ))}
            {filteredLeads.length > 25 && (
              <li style={{ padding: "12px 1.25rem", fontSize: "13px", color: "var(--gray-500)", textAlign: "center" }}>
                +{filteredLeads.length - 25} more leads included in the CSV
              </li>
            )}
          </ul>
        </>
      )}
    </div>
  );
}
