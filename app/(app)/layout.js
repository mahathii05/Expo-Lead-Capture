"use client";
// app/(app)/layout.js
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Providers from "@/components/Providers";
import { useAuth } from "@/hooks/useAuth";

function AuthGuard({ children }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  if (loading || !user) return null;
  return children;
}

export default function AppLayout({ children }) {
  return (
    <Providers>
      <AuthGuard>{children}</AuthGuard>
    </Providers>
  );
}
