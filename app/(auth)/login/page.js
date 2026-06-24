"use client";
// app/(auth)/login/page.js — Section A: Authentication & Profile Management
// Task 14 §A: Sign-up/Login with Email, Profile Setup (Name/Company/Designation/Email)
// Dynamic QR generation happens server-side on registration via supabase-schema.sql
// (qr_code_token default encode(gen_random_bytes(32), 'hex'))

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";

const ROLES = [
  { value: "exhibitor", label: "Exhibitor", desc: "Scan visitor QR codes & collect leads" },
  { value: "visitor",   label: "Visitor",   desc: "Share my QR code with exhibitors" },
];

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();

  const [mode, setMode]     = useState("register"); // "register" | "login"
  const [step, setStep]     = useState(1);           // register: step 1 = basic, step 2 = role
  const [form, setForm]     = useState({
    name: "", company: "", job_title: "", phone: "", email: "", role: "exhibitor",
  });
  const [error, setError]   = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleNextStep = (e) => {
    e.preventDefault();
    setError("");
    if (!form.name || !form.email) {
      setError("Please fill in your full name and email.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setError("Please enter a valid email address.");
      return;
    }
    setStep(2);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");
      login(data.user);
      router.push("/dashboard");
    } catch (err) {
      setError(err.message);
      setStep(1); // go back on error so email can be corrected
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      login(data.user);
      router.push("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        {/* Brand header */}
        <div className="auth-brand">
          <div className="auth-logo">⚡</div>
          <div>
            <h1 className="auth-title">ExpoLeads</h1>
            <p className="auth-tagline">by Tomatrix Technologies</p>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="auth-tabs">
          <button
            className={`auth-tab ${mode === "register" ? "auth-tab--active" : ""}`}
            onClick={() => { setMode("register"); setStep(1); setError(""); }}
            type="button"
          >
            Sign Up
          </button>
          <button
            className={`auth-tab ${mode === "login" ? "auth-tab--active" : ""}`}
            onClick={() => { setMode("login"); setStep(1); setError(""); }}
            type="button"
          >
            Sign In
          </button>
        </div>

        {/* ── REGISTER FLOW ── */}
        {mode === "register" && (
          <>
            {/* Step indicator */}
            <div className="auth-steps">
              <div className={`auth-step-dot ${step >= 1 ? "auth-step-dot--done" : ""}`}>1</div>
              <div className="auth-step-line" />
              <div className={`auth-step-dot ${step >= 2 ? "auth-step-dot--done" : ""}`}>2</div>
            </div>

            {step === 1 ? (
              <form onSubmit={handleNextStep} className="auth-form">
                <label className="field-label">Full Name *</label>
                <input
                  name="name"
                  placeholder="e.g. Priya Sharma"
                  value={form.name}
                  onChange={handleChange}
                  className="input"
                  autoFocus
                />
                <label className="field-label">Work Email *</label>
                <input
                  name="email"
                  placeholder="priya@company.com"
                  value={form.email}
                  onChange={handleChange}
                  className="input"
                  type="email"
                />
                <label className="field-label">Company</label>
                <input
                  name="company"
                  placeholder="Company name"
                  value={form.company}
                  onChange={handleChange}
                  className="input"
                />
                <label className="field-label">Designation / Job Title</label>
                <input
                  name="job_title"
                  placeholder="e.g. Sales Manager"
                  value={form.job_title}
                  onChange={handleChange}
                  className="input"
                />
                <label className="field-label">Phone (optional)</label>
                <input
                  name="phone"
                  placeholder="+91 98765 43210"
                  value={form.phone}
                  onChange={handleChange}
                  className="input"
                  type="tel"
                />
                {error && <p className="alert alert-error">{error}</p>}
                <button type="submit" className="btn btn-primary btn-lg">
                  Continue →
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="auth-form">
                <p className="auth-step2-hint">
                  How will you use ExpoLeads at the expo?
                </p>
                <div className="role-cards">
                  {ROLES.map((r) => (
                    <label
                      key={r.value}
                      className={`role-card ${form.role === r.value ? "role-card--selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={r.value}
                        checked={form.role === r.value}
                        onChange={handleChange}
                        className="role-card-radio"
                      />
                      <div>
                        <p className="role-card-title">{r.label}</p>
                        <p className="role-card-desc">{r.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
                <p className="auth-qr-note">
                  🪪 Your personal QR code will be generated automatically after sign-up.
                </p>
                {error && <p className="alert alert-error">{error}</p>}
                <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
                  {loading ? "Creating account…" : "Create Account →"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => { setStep(1); setError(""); }}
                  style={{ width: "auto", margin: "0.25rem auto 0" }}
                >
                  ← Back
                </button>
              </form>
            )}
          </>
        )}

        {/* ── LOGIN FLOW ── */}
        {mode === "login" && (
          <form onSubmit={handleLogin} className="auth-form">
            <p className="otp-hint">Enter your registered email to sign in.</p>
            <label className="field-label">Email Address</label>
            <input
              name="email"
              placeholder="priya@company.com"
              value={form.email}
              onChange={handleChange}
              className="input"
              type="email"
              autoFocus
            />
            {error && <p className="alert alert-error">{error}</p>}
            <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
              {loading ? "Signing in…" : "Sign In →"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
