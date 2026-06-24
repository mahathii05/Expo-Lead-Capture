"use client";
// hooks/useAuth.js
// Auth context using PDF schema: credit_balance, job_title, phone, role, qr_code_token
import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const supabase = createClient();
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async (userId) => {
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("id", userId)
      .single();
    if (!error && data) setUser(data);
  }, [supabase]);

  // Restore session from localStorage; re-fetch fresh credit_balance from DB
  useEffect(() => {
    const stored = localStorage.getItem("elc_user");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setUser(parsed);
        fetchProfile(parsed.id).finally(() => setLoading(false));
      } catch {
        localStorage.removeItem("elc_user");
        setLoading(false);
      }
    } else {
      setLoading(false);
    }
  }, [fetchProfile]);

  // ── Supabase Realtime subscription ─────────────────────────
  // As per PDF §5 Step 7: subscribe to credit_balance changes on the users row.
  // When the webhook updates credit_balance, Supabase emits a websocket event
  // and the scanner screen credit counter updates without a page refresh.
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel("credit-updates")
      .on(
        "postgres_changes",
        {
          event:  "UPDATE",
          schema: "public",
          table:  "users",
          filter: `id=eq.${user.id}`,
        },
        (payload) => {
          // Update credit_balance in context + localStorage from Realtime push
          const updated = { ...user, credit_balance: payload.new.credit_balance };
          setUser(updated);
          localStorage.setItem("elc_user", JSON.stringify(updated));
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user?.id, supabase]); // eslint-disable-line react-hooks/exhaustive-deps

  const login = (profile) => {
    setUser(profile);
    localStorage.setItem("elc_user", JSON.stringify(profile));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("elc_user");
  };

  // Called by the verify callback for immediate UX feedback before Realtime fires
  const updateCredits = (newCount) => {
    const updated = { ...user, credit_balance: newCount };
    setUser(updated);
    localStorage.setItem("elc_user", JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateCredits }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
