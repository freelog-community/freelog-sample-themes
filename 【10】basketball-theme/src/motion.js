import { WIDTH, HEIGHT, PLAYER_RADIUS, clamp, distance, mix } from './geometry.js';
import { runPath } from './routes.js';
export { WIDTH, HEIGHT, PLAYER_RADIUS, clamp } from './geometry.js';
// At maximum overlap, each marker's edge passes through the other's center.
export const SPACING = PLAYER_RADIUS;
const DELAY_SECONDS = 0.2;
const bounds = (x, y) => [
  clamp(x, PLAYER_RADIUS, WIDTH - PLAYER_RADIUS),
  clamp(y, PLAYER_RADIUS, HEIGHT - PLAYER_RADIUS),
];
const ease = t => t * t * (3 - 2 * t);

// Repair old drafts in team order. Only move a marker if its place is taken.
export function spacePlayers(players) {
  const placed = [];
  for (const position of players) {
    const p = bounds(...position);
    const fits = q => placed.every(other => distance(q, other) >= SPACING - 1e-7);
    let best = p;
    if (!fits(p)) {
      let min = Infinity;
      // Look for the closest free point around the blocking circles.
      for (const [x, y] of placed) {
        const direction = Math.atan2(p[1] - y, p[0] - x);
        for (let k = 0; k < 72; k++) {
          const angle = direction + k * Math.PI / 36;
          const q = bounds(x + SPACING * Math.cos(angle), y + SPACING * Math.sin(angle));
          const delta = distance(q, p);
          if (delta < min && fits(q)) {
            best = q;
            min = delta;
          }
        }
      }
    }
    placed.push(best);
  }
  return placed;
}

// Sweep the whole pointer segment so a fast drag cannot skip over a marker.
function sweep(blockers, start, end) {
  const dx = end[0] - start[0], dy = end[1] - start[1];
  const length2 = dx * dx + dy * dy;
  let fraction = 1;
  let blocker;
  for (const player of blockers) {
    const x = player[0] - start[0], y = player[1] - start[1];
    const dot = x * dx + y * dy;
    const discriminant = dot * dot - length2 * (x * x + y * y - SPACING ** 2);
    if (dot <= 1e-7 || discriminant <= 0) continue;
    const entry = Math.max(0, (dot - Math.sqrt(discriminant)) / length2);
    if (entry < fraction) {
      fraction = entry;
      blocker = player;
    }
  }
  return { position:mix(start, end, fraction), blocker };
}

export function dragPlayer(players, index, desired) {
  const end = bounds(...desired);
  const blockers = players.filter((_, i) => i !== index);
  const { position, blocker } = sweep(blockers, players[index], end);
  if (!blocker) return position;
  // Keep the tangential component so the pointer can slide around a screen.
  const nx = (position[0] - blocker[0]) / SPACING;
  const ny = (position[1] - blocker[1]) / SPACING;
  const inward = (end[0] - position[0]) * nx + (end[1] - position[1]) * ny;
  const slide = bounds(end[0] - nx * inward, end[1] - ny * inward);
  const result = sweep(blockers, position, slide).position;
  return sweep(blockers, players[index], result).position;
}

// A local sidestep can get trapped between two stationary players. Find a
// shortest route through visible points around their collision circles.
function detour(start, end, blockers) {
  if (!sweep(blockers, start, end).blocker) return;
  const points = [start, end];
  const count = 32;
  // Keep the chords between adjacent points outside the collision radius.
  const radius = (SPACING + 0.5) / Math.cos(Math.PI / count);
  for (const [x, y] of blockers) {
    for (let k = 0; k < count; k++) {
      const angle = 2 * Math.PI * k / count;
      const p = bounds(x + radius * Math.cos(angle), y + radius * Math.sin(angle));
      if (blockers.every(q => distance(p, q) >= SPACING)) points.push(p);
    }
  }

  const lengths = points.map(() => Infinity);
  const previous = [];
  const visited = new Set();
  lengths[0] = 0;
  for (;;) {
    let next = -1;
    let best = Infinity;
    for (const [i, p] of points.entries()) {
      if (visited.has(i)) continue;
      const estimate = lengths[i] + distance(p, end);
      if (estimate < best) {
        best = estimate;
        next = i;
      }
    }
    if (next < 0) return;
    if (next === 1) break;
    visited.add(next);
    for (const [i, p] of points.entries()) {
      if (visited.has(i)) continue;
      const length = lengths[next] + distance(points[next], p);
      if (length >= lengths[i] || sweep(blockers, points[next], p).blocker) continue;
      lengths[i] = length;
      previous[i] = next;
    }
  }

  // Use distance along the path so the player doesn't stop at each waypoint.
  return t => {
    const d = t * lengths[1];
    let b = 1;
    while (lengths[previous[b]] > d) b = previous[b];
    const a = previous[b];
    return mix(points[a], points[b], (d - lengths[a]) / (lengths[b] - lengths[a]));
  };
}

// For each pair, find the closest approach *between* consecutive samples.
// Working in relative coordinates reduces two moving discs to a single segment.
function closestContact(frames, i, j) {
  let closest = SPACING - 1e-6;
  let contact;
  for (let k = 1; k < frames.length; k++) {
    const a = frames[k - 1], b = frames[k];
    const x = a[i][0] - a[j][0], y = a[i][1] - a[j][1];
    const dx = b[i][0] - b[j][0] - x, dy = b[i][1] - b[j][1] - y;
    const t = clamp(-(x * dx + y * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const rx = x + t * dx, ry = y + t * dy;
    const d = Math.hypot(rx, ry);
    if (d >= closest) continue;
    closest = d;
    // When two centers coincide, sidestep perpendicular to relative travel.
    const speed = Math.hypot(dx, dy) || 1;
    const normal = d > 1e-5 ? [rx / d, ry / d] : [-dy / speed, dx / speed];
    contact = { at:k - 1 + t, normal, gap:SPACING + 1 - d };
  }
  return contact;
}

// Spread a correction over a time window, fading to zero at the two formations.
function sidestep(frames, player, start, at, normal, amount) {
  const end = frames.length - 1;
  const left = Math.max(start, at - 25), right = Math.min(end, at + 25);
  for (let k = Math.floor(left) + 1; k < right; k++) {
    const t = k < at ? (k - left) / (at - left) : (right - k) / (right - at);
    const shift = amount * ease(t);
    const [x, y] = frames[k][player];
    frames[k][player] = bounds(x + normal[0] * shift, y + normal[1] * shift);
  }
}

function room([x, y], [nx, ny]) {
  const along = (p, v, limit) => v > 0 ? (limit - PLAYER_RADIUS - p) / v
    : v < 0 ? (PLAYER_RADIUS - p) / v : Infinity;
  return Math.min(along(x, nx, WIDTH), along(y, ny, HEIGHT));
}

// A tightly packed corner may leave no room for local sidesteps. Open lanes in
// coordinate order, cross on separate rows, then close into the final positions.
// On every segment at least one axis maintains separation or widens an existing gap.
function lanes(values, size) {
  const order = values.map((_, i) => i).sort((a, b) => values[a] - values[b]);
  const result = [];
  let low = PLAYER_RADIUS;
  order.forEach((i, rank) => {
    const high = size - PLAYER_RADIUS - (values.length - 1 - rank) * SPACING;
    result[i] = clamp(values[i], low, high);
    low = result[i] + SPACING;
  });
  return result;
}

function crowdedMotion(from, to, lag) {
  // Give attackers a safe head start before the defenders are allowed to move.
  const initial = from.map((p, i) => {
    if (i >= 3) return p;
    const nearest = Math.min(...from.map((q, j) => i === j ? Infinity : distance(p, q)));
    const fraction = Math.max(0, nearest - SPACING) / (2 * distance(p, to[i]) || 1);
    return mix(p, to[i], Math.min(ease(lag), fraction));
  });
  const rows = lanes(initial.map((p, i) => (p[1] + to[i][1]) / 2), HEIGHT);
  function spread(team) {
    const x = lanes(team.map(p => p[0]), WIDTH);
    return [team.map((p, i) => [x[i], p[1]]), x.map((v, i) => [v, rows[i]])];
  }
  const frames = [from, initial, ...spread(initial), ...spread(to).reverse(), to];
  const times = [0, lag];
  const lengths = frames.slice(2).map((team, k) =>
    Math.max(1, ...team.map((p, i) => distance(p, frames[k + 1][i]))));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  for (const length of lengths) times.push(times.at(-1) + length / total * (1 - lag));
  times[times.length - 1] = 1;
  return { frames, times };
}

function planMotion(from, to, duration, runs) {
  const lag = Math.min(0.2, DELAY_SECONDS / duration);
  const times = Array.from({ length:101 }, (_, k) => k / 100);
  if (!times.includes(lag)) times.splice(Math.ceil(lag * 100), 0, lag);
  const starts = from.map((_, i) => i < 3 ? 0 : times.indexOf(lag));
  const moving = from.map((p, i) => !!runs[i] || distance(p, to[i]) > 1e-6);
  const drawn = runs.map((line, i) => runPath(from[i], line, to[i]));
  function tryPaths(paths) {
    const frames = times.map(t => from.map((p, i) => {
      const start = times[starts[i]];
      const progress = ease(Math.max(0, (t - start) / (1 - start)));
      return paths[i] ? bounds(...paths[i](progress)) : mix(p, to[i], progress);
    }));
    if (resolveContacts(frames, starts, moving)) return { frames, times };
  }
  const direct = tryPaths(drawn);
  if (direct) return direct;
  const blockers = from.filter((_, i) => !moving[i]);
  if (blockers.length) {
    const paths = from.map((p, i) => moving[i] && (detour(p, to[i], blockers) ?? drawn[i]));
    if (paths.some(Boolean)) {
      const around = tryPaths(paths);
      if (around) return around;
    }
  }
  if (drawn.length) {
    const straight = tryPaths([]);
    if (straight) return straight;
  }
  return crowdedMotion(from, to, lag);
}

function resolveContacts(frames, starts, moving) {
  for (let pass = 0; pass < 20; pass++) {
    let clear = true;
    for (let i = 0; i < moving.length; i++) {
      for (let j = i + 1; j < moving.length; j++) {
        const contact = closestContact(frames, i, j);
        if (!contact) continue;
        clear = false;
        let { at, normal, gap } = contact;
        // Stationary screens and defenders still waiting to react hold their ground.
        const weight = p => moving[p] && at > starts[p] ? (p < 3 ? 1 : 2) : 0;
        const wi = weight(i), wj = weight(j);
        if (!wi && !wj) continue;
        const positions = frames[Math.round(at)];
        const opposite = [-normal[0], -normal[1]];
        let a = wi ? room(positions[i], normal) : 0;
        let b = wj ? room(positions[j], opposite) : 0;
        // A baseline can block the shortest sidestep. Go around the other side.
        if (a + b < gap - 1) {
          const reverseGap = 2 * (SPACING + 1) - gap;
          const ra = wi ? room(positions[i], opposite) : 0;
          const rb = wj ? room(positions[j], normal) : 0;
          if (ra + rb >= reverseGap) {
            normal = opposite;
            gap = reverseGap;
            a = ra;
            b = rb;
          }
        }
        const shift = Math.min(a, Math.max(gap - b, gap * wi / (wi + wj)));
        if (wi) sidestep(frames, i, starts[i], at, normal, shift);
        if (wj) sidestep(frames, j, starts[j], at, normal, -Math.min(b, gap - shift));
      }
    }
    if (clear) return true;
  }
  return false;
}

// Cache just the active transition. Seeking and changing speed sample the same paths.
let cached;
export function movingPlayers(from, to, duration, t, runs = []) {
  const key = JSON.stringify([from, to, duration, runs]);
  if (cached?.key !== key) cached = { key, ...planMotion(from, to, duration, runs) };
  const { frames, times } = cached;
  const k = Math.max(1, times.findIndex(time => time >= t));
  const fraction = (t - times[k - 1]) / (times[k] - times[k - 1]);
  return frames[k - 1].map((p, i) => mix(p, frames[k][i], fraction));
}
