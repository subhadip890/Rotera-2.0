/** Optional: feedback and a searchable copy of circle events. Tables are in docs/supabase.sql. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { CONTRACT_ID } from "@/lib/network";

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

export interface CircleEventRecord {
  id?: number;
  circle_id: string;
  event_type:
    | "circle_created"
    | "circle_joined"
    | "circle_closed"
    | "contribution"
    | "cycle_closed"
    | "debt_repaid"
    | "deposit_withdrawn";
  wallet_address: string;
  /** The amount in the circle's own token. `details.token` says which one. */
  amount_xlm: number;
  tx_hash: string;
  details: { token?: string };
  created_at?: string;
}

/** A failed copy never stands in the way of the transaction it is about. */
export async function recordCircleEventToSupabase(event: CircleEventRecord): Promise<void> {
  if (!hasSupabase) return;
  try {
    const { error } = await (
      await db()
    )
      .from("circle_events")
      .insert({ ...event, contract_id: CONTRACT_ID });
    if (error) console.warn("Circle event was not copied:", error.message);
  } catch (e) {
    console.warn("Circle event was not copied:", e);
  }
}

export async function fetchCircleEventsFromSupabase(
  circleId: string,
): Promise<CircleEventRecord[]> {
  if (!hasSupabase) return [];
  const { data } = await (
    await db()
  )
    .from("circle_events")
    .select("*")
    .eq("contract_id", CONTRACT_ID)
    .eq("circle_id", circleId)
    .order("created_at", { ascending: false });
  return data ?? [];
}

/** Tells when somebody else in the circle does something. Returns how to stop. */
export function subscribeCircleEvents(circleId: string, onEvent: () => void): () => void {
  if (!hasSupabase) return () => {};
  let stop = () => {};
  let left = false;
  void db().then((supabase) => {
    if (left) return;
    const channel = supabase
      .channel(`circle_${circleId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "circle_events",
          filter: `circle_id=eq.${circleId}`,
        },
        ({ new: row }) => {
          if (row["contract_id"] === CONTRACT_ID) onEvent();
        },
      )
      .subscribe();
    stop = () => void supabase.removeChannel(channel);
  });
  return () => {
    left = true;
    stop();
  };
}
