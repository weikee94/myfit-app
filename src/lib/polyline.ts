import type { GeoPoint } from "@/lib/geo";

/**
 * Decodes a Google-encoded polyline (what Strava and most providers send as the activity's summary
 * route) into lat/lng points. `precision` is the number of decimal digits (5 for Google / Strava).
 */
export function decodePolyline(encoded: string, precision = 5): [number, number][] {
  const factor = 10 ** precision;
  const out: [number, number][] = [];
  let index = 0, lat = 0, lng = 0;

  const readValue = (): number | null => {
    let result = 0, shift = 0, byte: number;
    do {
      if (index >= encoded.length) return null;      // truncated input
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };

  while (index < encoded.length) {
    const dLat = readValue();
    const dLng = readValue();
    if (dLat === null || dLng === null) break;
    lat += dLat;
    lng += dLng;
    out.push([lat / factor, lng / factor]);
  }
  return out;
}

/** A decoded route as one drawable segment (no timestamps, so `t` is 0). */
export function routeSegments(encoded: string | null | undefined): GeoPoint[][] {
  if (!encoded) return [];
  const pts = decodePolyline(encoded);
  return pts.length > 1 ? [pts.map(([lat, lng]) => ({ lat, lng, t: 0 }))] : [];
}
