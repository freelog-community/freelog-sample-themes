import { WIDTH, HEIGHT, clamp } from './model.js';

export const isRoute = type => type === 'run' || type === 'pass';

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
