"use client";
// app/(app)/scanner/page.js
// Updated to: use credit_balance, write to connections table, support manual photo fallback
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useLeads } from "@/hooks/useLeads";
import Header from "@/components/Header";

export default function ScannerPage() {
  const { user } = useAuth();
  const { addLead } = useLeads();
  const router = useRouter();

  const [scanning, setScanning]         = useState(false);
  const [error, setError]               = useState("");
  const [pendingLead, setPendingLead]   = useState(null); // lead success popup state
  const [note, setNote]                 = useState("");
  const [saving, setSaving]             = useState(false);
  const [noCredits, setNoCredits]       = useState(false);
  const scannerRef = useRef(null);
  const html5QrRef = useRef(null);

  useEffect(() => {
    return () => {
      if (html5QrRef.current) html5QrRef.current.stop().catch(() => {});
    };
  }, []);

  const startScanner = async () => {
    if ((user?.credit_balance ?? 0) <= 0) { setNoCredits(true); return; }
    setError(""); setPendingLead(null); setNoCredits(false); setScanning(true);
    const { Html5Qrcode } = await import("html5-qrcode");
    try {
      const qr = new Html5Qrcode("qr-reader");
      html5QrRef.current = qr;
      await qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decoded) => handleScanSuccess(decoded, qr),
        () => {}
      );
    } catch {
      setError("Camera access denied. Please allow camera permissions.");
      setScanning(false);
    }
  };

  const stopScanner = () => {
    if (html5QrRef.current) {
      html5QrRef.current.stop().then(() => {
        html5QrRef.current = null;
        setScanning(false);
      });
    }
  };

  const handleScanSuccess = async (decodedText, qr) => {
    await qr.stop();
    html5QrRef.current = null;
    setScanning(false);

    try {
      let profileData;
      try { profileData = JSON.parse(decodedText); }
      catch {
        // Could be a URL with ?uid= or a raw token
        try {
          const url     = new URL(decodedText);
          const token   = url.searchParams.get("uid") || url.pathname.split("/").pop();
          profileData   = { id: token, rawUrl: decodedText };
        } catch {
          // Treat raw string as qr_code_token
          profileData = { id: decodedText, rawUrl: decodedText };
        }
      }

      // Fetch visitor profile from /api/users/[id] (resolves by qr_code_token or uuid)
      const visitorProfile = await fetchVisitorProfile(profileData);
      if (!visitorProfile) {
        setError("Could not resolve this QR code. Ask the visitor to show their profile.");
        return;
      }

      // Show Lead Success Popup (PDF Wireframe B) — user confirms before saving
      setPendingLead(visitorProfile);
      setNote("");
    } catch {
      setError("Invalid QR code format.");
    }
  };

  const fetchVisitorProfile = async (profileData) => {
    try {
      if (profileData.name && profileData.email) return profileData;
      const res = await fetch(`/api/users/${profileData.id}`);
      if (!res.ok) return null;
      return await res.json();
    } catch { return null; }
  };

  // Called when user taps SAVE LEAD in the popup.
  // POST /api/connections deducts 1 credit AND saves the lead atomically
  // (PDF §2, Exhibitor Journey Steps 5–7).
  const handleSaveLead = async () => {
    if (!pendingLead) return;
    setSaving(true);
    try {
      const lead = await addLead({ ...pendingLead, notes: note.trim() });
      router.push(`/leads/${lead.id}`);
    } catch (err) {
      setError("Failed to save lead: " + err.message);
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setPendingLead(null);
    setNote("");
  };

  return (
    <div className="page">
      <Header title="Scan Visitor QR" backTo="/dashboard" />

      {/* ── Credit gate (PDF Journey Step: Credit balance > 0?) ── */}
      {noCredits && (
        <div className="gate-box">
          <div className="gate-icon">🔒</div>
          <h2 className="gate-title">No credits left</h2>
          <p className="gate-sub">
            You need at least 1 credit to capture a lead.<br />
            Buy a pack to continue scanning.
          </p>
          <button className="btn btn-primary" onClick={() => router.push("/buy-credits")}>
            Buy Credits
          </button>
        </div>
      )}

      {/* ── Scanner Screen (PDF Wireframe A) ── */}
      {!noCredits && !pendingLead && (
        <>
          <div className="credit-counter">
            <span>Credits Remaining: <strong>{user?.credit_balance ?? 0}</strong></span>
            <button className="btn-link" onClick={() => router.push("/buy-credits")}>Buy More</button>
          </div>

          <div className="scanner-wrapper">
            <div id="qr-reader" ref={scannerRef} className="qr-reader" />
            {!scanning && (
              <div className="scanner-placeholder">
                <span className="qr-icon">⬛</span>
                <p>Align visitor QR code within frame</p>
              </div>
            )}
          </div>

          {error && <p className="alert alert-error">{error}</p>}

          <div className="scanner-actions">
            {!scanning ? (
              <button className="btn btn-primary btn-lg" onClick={startScanner}>
                📷 Scan QR Code
              </button>
            ) : (
              <button className="btn btn-outline btn-lg" onClick={stopScanner}>
                ⏹ Stop Camera
              </button>
            )}
          </div>

          <p className="scanner-hint">
            Point the camera at the visitor&apos;s QR code.<br />
            Each successful scan uses <strong>1 credit</strong>.
          </p>
        </>
      )}

      {/* ── Lead Success Popup (PDF Wireframe B) ── */}
      {pendingLead && (
        <div className="popup-overlay">
          <div className="popup-card">
            <div className="popup-success-header">
              <span className="popup-check">✓</span>
              <h2>Lead Captured!</h2>
            </div>

            <div className="popup-avatar">
              {(pendingLead.name || "?").split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2)}
            </div>

            <div className="popup-contact">
              <p className="popup-name">{pendingLead.name}</p>
              <p className="popup-role">{pendingLead.job_title} · {pendingLead.company}</p>
              {pendingLead.email && <p className="popup-detail">✉ {pendingLead.email}</p>}
              {pendingLead.phone && <p className="popup-detail">📞 {pendingLead.phone}</p>}
            </div>

            <textarea
              className="note-textarea"
              placeholder="Add a Note (optional) — e.g. Interested in enterprise plan…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
            />

            <div className="popup-credit-banner">
              1 Credit Deducted · Remaining: {(user?.credit_balance ?? 1) - 1}
            </div>

            <button className="btn btn-primary" onClick={handleSaveLead} disabled={saving}>
              {saving ? "Saving…" : "SAVE LEAD"}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={handleDiscard} style={{ width: "auto", margin: "0.25rem auto" }}>
              Discard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
