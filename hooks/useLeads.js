"use client";
// hooks/useLeads.js
// Uses the "connections" table exactly as specified in PDF §3 — no
// denormalized visitor columns. Contact details (name/email/phone/company/
// job_title) come from a join against "users" via scanned_user_id, and for
// manual-photo captures (no scanned_user_id) only card_photo_url is shown.
import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "./useAuth";

const LeadsContext = createContext(null);

export function LeadsProvider({ children }) {
  const { user, updateCredits } = useAuth();
  const supabase = createClient();
  const [leads, setLeads]           = useState([]);
  const [loadingLeads, setLoading]  = useState(false);

  const fetchLeads = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    // Join scanned_user_id → users for contact details (PDF §3: no
    // denormalized fields on connections).
    const { data, error } = await supabase
      .from("connections")
      .select("*, scanned_user:scanned_user_id(name, email, phone, company, job_title)")
      .eq("scanner_user_id", user.id)
      .order("timestamp", { ascending: false });
    if (!error && data) setLeads(data);
    setLoading(false);
  }, [user?.id, supabase]);

  useEffect(() => { fetchLeads(); }, [fetchLeads]);

  // Save a new connection + deduct 1 credit via POST /api/connections
  // (PDF §2, Exhibitor Journey Steps 5–7).
  const addLead = async (visitorData, captureMethod = "qr_scan") => {
    if (!user?.id) throw new Error("Not authenticated");

    const res = await fetch("/api/connections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scannerUserId: user.id,
        scannedUserId: visitorData?.id ?? null,
        expoEventId:   user.expo_event_id ?? null,
        notes:         visitorData?.notes ?? "",
        cardPhotoUrl:  visitorData?.cardPhotoUrl ?? null,
        captureMethod,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to save lead");

    setLeads((prev) => [{ ...data.connection, scanned_user: visitorData ?? null }, ...prev]);
    updateCredits(data.newBalance);
    return data.connection;
  };

  const updateNote = async (leadId, notes) => {
    const { error } = await supabase
      .from("connections")
      .update({ notes })
      .eq("id", leadId)
      .eq("scanner_user_id", user.id);
    if (error) throw error;
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, notes } : l)));
  };

  // Mark all un-exported leads as exported after CSV download
  const markExported = async () => {
    await supabase.rpc("mark_exported", { p_scanner_user_id: user.id });
    setLeads((prev) => prev.map((l) => ({ ...l, exported: true })));
  };

  return (
    <LeadsContext.Provider value={{ leads, loadingLeads, addLead, updateNote, markExported, fetchLeads }}>
      {children}
    </LeadsContext.Provider>
  );
}

export function useLeads() {
  const ctx = useContext(LeadsContext);
  if (!ctx) throw new Error("useLeads must be used inside LeadsProvider");
  return ctx;
}
