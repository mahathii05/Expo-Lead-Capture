// lib/exportCSV.js
// Exports connections table rows (PDF §3 schema) to CRM-ready CSV.
// Contact fields come from the joined "scanned_user" (users table via
// scanned_user_id) — connections itself has no denormalized visitor columns.
export function exportLeadsToCSV(leads) {
  if (!leads.length) return;

  const headers = [
    "Name", "Email", "Phone", "Company", "Job Title",
    "Notes", "Capture Method", "Credit Cost", "Scanned At", "Exported"
  ];

  const rows = leads.map((l) => {
    const visitor = l.scanned_user ?? {};
    return [
      visitor.name      ?? "",
      visitor.email     ?? "",
      visitor.phone     ?? "",
      visitor.company   ?? "",
      visitor.job_title ?? "",
      l.notes           ?? "",
      l.capture_method  ?? "qr_scan",
      l.credit_cost     ?? 1,
      new Date(l.timestamp).toLocaleString("en-IN"),
      l.exported ? "Yes" : "No",
    ];
  });

  const csv = [headers, ...rows]
    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
