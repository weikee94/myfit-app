export interface GeoPoint { lat: number; lng: number; t: number }

/** Great-circle distance in metres. */
export function haversineM(a: GeoPoint, b: GeoPoint): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** "m:ss" for a duration in seconds; "h:mm:ss" from an hour. */
export function formatElapsed(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** "m:ss" per km, or "-:--" when there isn't enough distance yet. */
export function formatPacePerKm(sec: number, metres: number): string {
  if (metres < 50 || sec <= 0) return "-:--";
  const p = Math.round(sec / (metres / 1000));
  return `${Math.floor(p / 60)}:${String(p % 60).padStart(2, "0")}`;
}
