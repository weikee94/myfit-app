import type { GeoPoint } from "@/lib/geo";

// The GPS trace drawn as SVG (no map tiles): equirectangular projection fitted to the box.
export default function RouteTrace({ segments }: { segments: GeoPoint[][] }) {
  const pts = segments.flat();
  const W = 400, H = 300, PAD = 24;

  if (pts.length < 2) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        {pts.length ? "Tracking…" : "Your route will appear here"}
      </div>
    );
  }

  const meanLat = pts.reduce((t, p) => t + p.lat, 0) / pts.length;
  const k = Math.cos((meanLat * Math.PI) / 180);
  const xs = pts.map((p) => p.lng * k), ys = pts.map((p) => -p.lat);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY, 1e-5);
  const scale = Math.min((W - 2 * PAD) / span, (H - 2 * PAD) / span);
  const ox = (W - (maxX - minX) * scale) / 2, oy = (H - (maxY - minY) * scale) / 2;
  const proj = (p: GeoPoint) => [ox + (p.lng * k - minX) * scale, oy + (-p.lat - minY) * scale] as const;
  const first = proj(pts[0]), last = proj(pts[pts.length - 1]);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" role="img" aria-label="Route">
      {segments.filter((s) => s.length > 1).map((s, i) => (
        <polyline
          key={i}
          points={s.map((p) => proj(p).join(",")).join(" ")}
          fill="none" stroke="hsl(var(--route))" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"
        />
      ))}
      <circle cx={first[0]} cy={first[1]} r={7} fill="hsl(var(--success))" stroke="hsl(var(--background))" strokeWidth={3} />
      <circle cx={last[0]} cy={last[1]} r={8} fill="hsl(var(--info))" stroke="hsl(var(--background))" strokeWidth={3} />
    </svg>
  );
}
