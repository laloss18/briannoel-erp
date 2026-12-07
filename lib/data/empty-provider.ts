/**
 * Lightweight build-time stub used when NEXT_PUBLIC_DATA_MODE === "supabase"
 * so webpack drops MockDataProvider, IndexedDbDataProvider, and @/data/mocks
 * completely from production bundles.
 */
export class MockDataProvider {
  constructor() {
    throw new Error("Mock providers are disabled in Supabase production builds.");
  }
}

export class IndexedDbDataProvider {
  constructor() {
    throw new Error("Mock providers are disabled in Supabase production builds.");
  }
}
