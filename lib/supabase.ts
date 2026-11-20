// Supabase client for the ledger table. Server-side use only (route handlers).
// Uses the anon key: the table's row level security only allows select and insert.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase is not configured");
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}
