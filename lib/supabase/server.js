// lib/supabase/server.js  — server-side / API route client
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role client for API routes that need to bypass RLS.
 * Never expose SUPABASE_SERVICE_ROLE_KEY to the browser.
 */
export function createAdminClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  );
}
