import { createBrowserClient } from "@supabase/ssr";

export function createSupabaseBrowserClient(
  overrideUrl?: string,
  overrideKey?: string
) {
  const url = overrideUrl || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    overrideKey ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return null;
  }

  return createBrowserClient(url, key);
}
