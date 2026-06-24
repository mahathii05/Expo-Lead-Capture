"use client";
// app/(app)/my-qr/page.js — Section A: Dynamic QR Generation (Task 14 §A)
// Every registered user gets a unique "My QR Code" containing their qr_code_token.
// The QR is generated client-side from the token stored in the users table.
// Visitors show this QR; exhibitors scan it to capture contact details.

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import Header from "@/components/Header";

export default function MyQRPage() {
  const { user } = useAuth();
  const containerRef = useRef(null);
  const [qrReady, setQrReady] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    if (!user?.qr_code_token || !containerRef.current) return;

    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
    script.onload = () => {
      if (!containerRef.current) return;
      containerRef.current.innerHTML = "";
      new window.QRCode(containerRef.current, {
        text:         user.qr_code_token,
        width:        220,
        height:       220,
        colorDark:    "#0C447C",
        colorLight:   "#ffffff",
        correctLevel: window.QRCode.CorrectLevel.H,
      });
      setQrReady(true);
    };
    document.body.appendChild(script);
    return () => {
      if (document.body.contains(script)) document.body.removeChild(script);
    };
  }, [user?.qr_code_token]);

  const handleDownload = () => {
    const canvas = containerRef.current?.querySelector("canvas");
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `my-qr-${user?.name?.replace(/\s+/g, "-").toLowerCase() ?? "code"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  };

  return (
    <div className="page">
      <Header title="My QR Code" backTo="/dashboard" />

      <div className="qr-page-body">
        <p className="qr-page-hint">
          Show this to exhibitors — they scan it to instantly capture your contact details.
        </p>

        {/* QR card with identity overlay */}
        <div className="qr-card-new">
          <div className="qr-card-header">
            <div className="qr-card-avatar">
              {(user?.name ?? "?").split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2)}
            </div>
            <div>
              <p className="qr-card-name">{user?.name}</p>
              <p className="qr-card-role">{user?.job_title}{user?.company ? ` · ${user.company}` : ""}</p>
            </div>
          </div>

          <div className="qr-canvas-wrapper">
            <div ref={containerRef} className="qr-canvas-container" />
            {!qrReady && (
              <div className="qr-loading">
                <div className="qr-loading-dot" />
                <p>Generating…</p>
              </div>
            )}
          </div>

          <div className="qr-card-footer">
            {user?.email && <p className="qr-contact-line">✉ {user.email}</p>}
            {user?.phone && <p className="qr-contact-line">📞 {user.phone}</p>}
          </div>
        </div>

        {/* Token reference */}
        <div className="qr-token-row">
          <span className="qr-token-label">QR Token</span>
          <span className="qr-token-value">{user?.qr_code_token?.slice(0, 16)}…</span>
        </div>

        {/* Actions */}
        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "10px" }}>
          <button
            className="btn btn-primary"
            onClick={handleDownload}
            disabled={!qrReady}
            style={{ margin: 0, width: "100%" }}
          >
            {downloaded ? "✓ Downloaded!" : "⬇ Download QR as PNG"}
          </button>
          <button
            className="btn btn-outline"
            onClick={() => window.print()}
            style={{ margin: 0, width: "100%" }}
          >
            🖨 Print QR Code
          </button>
        </div>

        {/* Usage tip */}
        <div className="qr-tip-box">
          <p className="qr-tip-title">Tip</p>
          <p className="qr-tip-text">
            Save this QR to your phone's home screen or print it on a lanyard card.
            Each scan by an exhibitor uses 1 of their credits — your contact details
            are shared instantly and securely.
          </p>
        </div>
      </div>
    </div>
  );
}
