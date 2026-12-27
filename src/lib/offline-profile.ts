/**
 * Minimum non-secret offline profile snapshot for UI identity continuity.
 *
 * Security rules:
 * - Stores ONLY display name, non-secret user ID, email (for account-mismatch guard),
 *   and timestamp.
 * - NEVER stores passwords, access tokens, refresh tokens, cookies, or session secrets.
 * - Does NOT bypass authentication or authorization checks; server calls still verify
 *   the real Supabase session.
 */

export type OfflineProfileSnapshot = {
  id: string;
  displayName: string;
  email: string;
  savedAt: string;
};

const STORAGE_KEY = "student-os-offline-profile-v1";

export function saveOfflineProfile(profile: {
  id: string;
  displayName: string;
  email: string;
}): void {
  if (typeof window === "undefined" || !profile.id) return;
  const snapshot: OfflineProfileSnapshot = {
    id: profile.id,
    displayName: (profile.displayName || "Student").trim().slice(0, 80),
    email: (profile.email || "").trim().slice(0, 160),
    savedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors safely.
  }
}

export function loadOfflineProfile(): OfflineProfileSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineProfileSnapshot>;
    if (!parsed || typeof parsed.id !== "string" || !parsed.id.trim()) return null;
    return {
      id: parsed.id.trim(),
      displayName:
        typeof parsed.displayName === "string" && parsed.displayName.trim()
          ? parsed.displayName.trim()
          : "Student",
      email: typeof parsed.email === "string" ? parsed.email.trim() : "",
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : "",
    };
  } catch {
    return null;
  }
}

export function clearOfflineProfile(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
