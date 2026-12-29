// Residents are anonymous, so we give each browser a random id and remember it.
// The id is stored in localStorage so the same browser keeps the same id on later visits.
const STORAGE_KEY = "stormtrace-user-id";

export function getAnonymousUserId(): string {
  // localStorage can be blocked (private mode, some browser settings), so use try/catch.
  try {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing) {
      return existing;
    }
    const id = `anon-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    // Storage unavailable: still send a random id for this submission.
    return `anon-${Math.random().toString(36).slice(2, 8)}`;
  }
}
