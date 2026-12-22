import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
// Always browse anonymously, even in a browser with an active operator session.
export const db = url && key ? createClient(url, key, {
  auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: false, storageKey: "kasami-renter" },
}) : null;
