const key = (userId: string, role: string) => `sln-caf:tour-seen:${role}:${userId}`;

export function hasSeenTour(userId: string, role: string) {
  try {
    return localStorage.getItem(key(userId, role)) !== null;
  } catch {
    return true;
  }
}

export function markTourSeen(userId: string, role: string) {
  try {
    localStorage.setItem(key(userId, role), new Date().toISOString());
  } catch {}
}
