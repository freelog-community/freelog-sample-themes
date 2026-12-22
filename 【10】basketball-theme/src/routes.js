import { WIDTH, HEIGHT, PLAYER_RADIUS, clamp, distance, mix } from './geometry.js';

export const isRoute = type => type === 'run' || type === 'pass';

// Older diagrams start just outside the player's outline to leave the arrow visible.
export function runnerAt(players, start) {
  let nearest = PLAYER_RADIUS + 20;
  let runner = null;
  players.forEach((p, i) => {
    const d = distance(start, p);
    if (d < nearest) {
      nearest = d;
      runner = i;
    }
  });
  return runner;
}

export function runLines(step) {
  const runs = [];
  for (const line of step.lines ?? []) {
    if (line.type !== 'run' || line.points.length < 2) continue;
    const player = 'player' in line ? line.player : runnerAt(step.players, line.points[0]);
    if (player != null) runs[player] = line;
  }
  return runs;
}

// Bend is the signed distance from the chord to the midpoint of the curve.
// A quadratic Bézier needs twice that offset at its control point.
export function routeGeometry(points, bend = 0) {
  const [x, y] = points[0], [u, v] = points.at(-1);
  const length = Math.hypot(u - x, v - y);
  const nx = (y - v) / (length || 1), ny = (u - x) / (length || 1);
  const mx = (x + u) / 2, my = (y + v) / 2;
  return {
    length, nx, ny,
    middle: [mx + bend * nx, my + bend * ny],
    control: [mx + 2 * bend * nx, my + 2 * bend * ny],
  };
}

// Both the SVG and the playback sampler use the same quadratic segments,
// including the midpoint smoothing used by older freehand routes.
export function segments({ type, points, bend }) {
  if (isRoute(type) && points.length === 2) {
    return [{ control:routeGeometry(points, bend).control, end:points[1] }];
  }
  return points.slice(1).map((p, i) => {
    const next = points[i + 2];
    return next ? { control:p, end:mix(p, next, 0.5) } : { end:p };
  });
}

export function runPath(from, line, to) {
  // Measure once per transition. Travel by arc length, including any short
  // connection between the arrow and a manually positioned next formation.
  const points = [from];
  const lengths = [0];
  function add(p) {
    const d = distance(points.at(-1), p);
    if (d < 1e-8) return;
    points.push(p);
    lengths.push(lengths.at(-1) + d);
  }
  add(line.points[0]);
  for (const { control, end } of segments(line)) {
    const start = points.at(-1);
    if (control) {
      const count = Math.max(2, 2 * Math.ceil((distance(start, control) + distance(control, end)) / 12));
      for (let k = 1; k < count; k++) {
        const t = k / count;
        add(mix(mix(start, control, t), mix(control, end, t), t));
      }
    }
    add(end);
  }
  add(to);
  return progress => {
    if (progress <= 0 || points.length === 1) return from;
    if (progress >= 1) return to;
    const d = progress * lengths.at(-1);
    let a = 0, b = lengths.length - 1;
    while (b - a > 1) {
      const mid = (a + b) >> 1;
      if (lengths[mid] < d) a = mid;
      else b = mid;
    }
    return mix(points[a], points[b], (d - lengths[a]) / (lengths[b] - lengths[a]));
  };
}

function limitBend(points, geometry, bend) {
  if (Math.abs(bend) < 5) return 0;
  const { nx, ny, length } = geometry;
  let limit = length;
  // Keep the arc within the board, even when an endpoint is near an edge.
  for (const [i, size, normal] of [[0, WIDTH, nx], [1, HEIGHT, ny]]) {
    if (!normal) continue;
    const edge = normal * bend > 0 ? size : 0;
    const a = Math.abs(points[0][i] - edge);
    const b = Math.abs(points.at(-1)[i] - edge);
    limit = Math.min(limit, (Math.sqrt(a) + Math.sqrt(b)) ** 2 / (4 * Math.abs(normal)));
  }
  return clamp(bend, -limit, limit);
}

export function dragBend(line, dx, dy) {
  const geometry = routeGeometry(line.points);
  const bend = (line.bend ?? fitBend(line.points)) + geometry.nx * dx + geometry.ny * dy;
  return limitBend(line.points, geometry, bend);
}

// Fit one smooth arc to the gesture. With fixed endpoints, displacement at
// fraction t along the chord is 4t(1-t) times the unknown midpoint offset.
export function fitBend(points) {
  const geometry = routeGeometry(points);
  const { length, nx, ny } = geometry;
  if (length < 1 || points.length <= 2) return 0;
  const [x, y] = points[0];
  let sum = 0, weight = 0;
  for (const [a, b] of points) {
    const t = ((a - x) * ny - (b - y) * nx) / length;
    if (t <= 0 || t >= 1) continue;
    const factor = 4 * t * (1 - t);
    sum += factor * ((a - x) * nx + (b - y) * ny);
    weight += factor * factor;
  }
  return limitBend(points, geometry, weight > 0.01 ? sum / weight : 0);
}
