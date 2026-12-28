/** Optional: where feedback goes. The table is in docs/supabase.sql. */
import type { SupabaseClient } from "@supabase/supabase-js";

const URL = import.meta.env.VITE_SUPABASE_URL || "";
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

/** False without credentials. The app then hides what needs them. */
export const hasSupabase = Boolean(URL && KEY);

let client: Promise<SupabaseClient> | undefined;
const db = () => (client ??= import("@supabase/supabase-js").then((m) => m.createClient(URL, KEY)));

export async function submitFeedbackToSupabase(data: {
  wallet_address: string | null;
  rating: number;
  comment: string;
  page: string;
}): Promise<boolean> {
  if (!hasSupabase) return false;
  try {
    const { error } = await (await db()).from("feedback").insert(data);
    return !error;
  } catch {
    return false;
  }
}
