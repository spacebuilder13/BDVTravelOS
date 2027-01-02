import React from 'react';

const HEIGHTS = [70, 140, 118, 212, 122];
const short = (name) => (name.length > 18 ? `${name.slice(0, 17)}…` : name);

/** Below both its neighbours, where a name above the point would sit on the line. */
const isLow = (at, i) => at.length > 1 && [at[i - 1], at[i + 1]].every(n => !n || n.y < at[i].y);

export default function RouteDiagram({ points }) {
  const width = Math.max(640, points.length * 145);
  const at = points.map((p, i) => ({
    ...p, x: points.length === 1 ? width / 2 : 80 + (i * (width - 160)) / (points.length - 1), y: HEIGHTS[i % HEIGHTS.length],
  }));
  return (
    <div className="v16-route" tabIndex={points.length > 4 ? 0 : undefined} role="img"
      aria-label={`Route: ${points.map(p => p.name).join(' to ')}`}>
      <svg viewBox={`0 0 ${width} 270`} style={{ minWidth: width > 640 ? width : undefined }} aria-hidden="true">
        <g className="waves">{Array.from({ length: 24 }, (_, i) => <path key={i} d={`M-40 ${10 * i} q130 -80 280 0 ${'t440 -40 '.repeat(Math.ceil(width / 440))}`} />)}</g>
        <polyline points={at.map(p => `${p.x},${p.y}`).join(' ')} />
        {at.map((p, i) => (
          <g key={p.id} transform={`translate(${p.x},${p.y})`}>
            <circle r="8" /><text textAnchor="middle" y={isLow(at, i) ? 32 : -19}>{short(p.name)}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
