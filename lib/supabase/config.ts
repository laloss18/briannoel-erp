export interface SupabasePublicConfig {
  url: string;
  publishableKey: string;
}

export function getSupabaseConfig(): SupabasePublicConfig {
  return {
    url: (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim(),
    publishableKey: (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "").trim(),
  };
}

/**
 * Returns true when the app is configured to run against Supabase
 * (i.e. NEXT_PUBLIC_DATA_MODE !== "mock" and public credentials are present).
 */
export function isSupabaseMode(): boolean {
  if (process.env.NEXT_PUBLIC_DATA_MODE === "mock") {
    return false;
  }
  const { url, publishableKey } = getSupabaseConfig();
  return url.length > 0 && publishableKey.length > 0;
}
