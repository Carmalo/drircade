// Draws a road seen from above. x runs right to left because the game world does.
export function fit(route, w, h, pad) {
  const pts = route.pts.concat(route.cut || []),
    xs = pts.map(p => p[0]),
    zs = pts.map(p => p[1]),
    x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    z0 = Math.min(...zs),
    z1 = Math.max(...zs),
    k = Math.min((w - pad * 2) / (x1 - x0), (h - pad * 2) / (z1 - z0)),
    ox = (w - (x1 - x0) * k) / 2,
    oy = (h - (z1 - z0) * k) / 2;
  return (x, z) => [ox + (x1 - x) * k, oy + (z1 - z) * k];
}
export function routeSvg(route, w = 160, h = 120) {
  const at = fit(route, w, h, 8),
    d = pts =>
      'M' +
      pts
        .map(([x, z]) =>
          at(x, z)
            .map(n => n.toFixed(1))
            .join(' '),
        )
        .join('L');
  const [sx, sy] = at(...route.start);
  return `<svg class="route" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d(route.pts)}Z"/>${route.cut?.length ? `<path class="cut" d="${d(route.cut)}"/>` : ''}<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="5"/></svg>`;
}
