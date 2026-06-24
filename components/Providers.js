"use client";
// components/Providers.js
import { AuthProvider } from "@/hooks/useAuth";
import { LeadsProvider } from "@/hooks/useLeads";

export default function Providers({ children }) {
  return (
    <AuthProvider>
      <LeadsProvider>{children}</LeadsProvider>
    </AuthProvider>
  );
}
