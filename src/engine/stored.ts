/** A value of the browser storage, or null when there is none (or it is blocked). */
export function getStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
