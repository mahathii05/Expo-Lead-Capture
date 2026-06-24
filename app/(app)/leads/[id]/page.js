"use client";
// app/(app)/leads/[id]/page.js — uses connections table field names
import { useState, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useLeads } from "@/hooks/useLeads";
import Header from "@/components/Header";

const getInitials = (name = "") =>
  name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);

const formatTime = (iso) =>
  new Date(iso).toLocaleString("en-IN", {
    weekday: "short", day: "2-digit", month: "short",
    year: "numeric", hour: "2-digit", minute: "2-digit",
  });

export default function LeadDetailPage() {
  const { id } = useParams();
  const { leads, updateNote } = useLeads();
  const router = useRouter();
  const params = useSearchParams();

  const lead = leads.find((l) => l.id === id);
  // Pre-fill note from scanner page ?note= param
  const [note, setNote]     = useState(lead?.notes || params.get("note") || "");
  const [saved, setSaved]   = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (lead?.notes) setNote(lead.notes);
  }, [lead?.notes]);

  if (!lead) {
    return (
      <div className="page">
        <Header title="Lead Not Found" backTo="/leads" />
        <div className="empty-state">
          <p>This lead doesn&apos;t exist.</p>
          <button className="btn btn-primary" onClick={() => router.push("/leads")}>
            Back to Leads
          </button>
        </div>
      </div>
    );
  }

  const handleSaveNote = async () => {
    setSaving(true);
    await updateNote(lead.id, note);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="page">
      <Header title="Lead Detail" backTo="/leads" />

      <div className="detail-header">
        <div className="detail-avatar">{getInitials(lead.scanned_user?.name)}</div>
        <div>
          <h2 className="detail-name">{lead.scanned_user?.name || "Unknown (manual capture)"}</h2>
          <p className="detail-role">
            {lead.scanned_user?.job_title} · {lead.scanned_user?.company}
          </p>
        </div>
      </div>

      <div className="card">
        <table className="detail-table">
          <tbody>
            {lead.scanned_user?.email && (
              <tr>
                <td className="detail-label">📧 Email</td>
                <td><a href={`mailto:${lead.scanned_user.email}`} className="detail-link">{lead.scanned_user.email}</a></td>
              </tr>
            )}
            {lead.scanned_user?.phone && (
              <tr>
                <td className="detail-label">📞 Phone</td>
                <td><a href={`tel:${lead.scanned_user.phone}`} className="detail-link">{lead.scanned_user.phone}</a></td>
              </tr>
            )}
            <tr>
              <td className="detail-label">🏢 Company</td>
              <td>{lead.scanned_user?.company || "—"}</td>
            </tr>
            <tr>
              <td className="detail-label">💼 Role</td>
              <td>{lead.scanned_user?.job_title || "—"}</td>
            </tr>
            {lead.card_photo_url && (
              <tr>
                <td className="detail-label">🖼️ Card Photo</td>
                <td><a href={lead.card_photo_url} target="_blank" rel="noreferrer" className="detail-link">View photo</a></td>
              </tr>
            )}
            <tr>
              <td className="detail-label">🕐 Scanned</td>
              <td>{formatTime(lead.timestamp)}</td>
            </tr>
            <tr>
              <td className="detail-label">📸 Method</td>
              <td>{lead.capture_method === "qr_scan" ? "QR Scan" : "Manual Photo"}</td>
            </tr>
            <tr>
              <td className="detail-label">📤 Exported</td>
              <td>{lead.exported ? "Yes" : "Not yet"}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="section-label">Quick Note</div>
      <div className="note-section">
        <textarea
          className="note-textarea"
          value={note}
          onChange={(e) => { setNote(e.target.value); setSaved(false); }}
          placeholder='e.g. "Interested in enterprise pricing, follow up Monday"'
          rows={4}
        />
        <button className="btn btn-primary" onClick={handleSaveNote} disabled={saving}>
          {saved ? "✓ Saved!" : saving ? "Saving…" : "Save Note"}
        </button>
      </div>
    </div>
  );
}
