import { ballPosition, WIDTH, HEIGHT } from './model.js';
import { isRoute, routeGeometry } from './routes.js';

// A seeded maple floor keeps the grain identical across re-renders and screenshots.
export function paintFloor(canvas) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width = WIDTH * 2;
  const h = canvas.height = HEIGHT * 2;
  let seed = 307;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  ctx.fillStyle = '#e9ba83';
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 34) {
    for (let x = -Math.floor(random() * 420); x < w;) {
      const length = 275 + Math.round(random() * 500);
      const shade = random() * 14 - 7;
      const light = random() * 12 - 6;
      ctx.fillStyle = `rgb(${234 + light + shade},${185 + light + shade * 1.4},${129 + light + shade * 1.7})`;
      ctx.fillRect(x, y, length, 34);
      ctx.fillStyle = '#874e2125';
      ctx.fillRect(x, y, length, 1);
      ctx.fillRect(x, y, 1, 34);
      ctx.fillStyle = '#ffefd939';
      ctx.fillRect(x, y + 1, length, 1);
      for (let k = 0; k < 80; k++) {
        const start = x + random() * length;
        const end = Math.min(x + length, start + 12 + random() * 280);
        const v = y + 3 + random() * 28;
        ctx.beginPath();
        ctx.moveTo(start, v);
        ctx.quadraticCurveTo((start + end) / 2, v + random() * 6 - 3, end, v);
        ctx.lineWidth = random() * 1.6;
        ctx.strokeStyle = random() > 0.45 ? '#99592312' : '#fff4d526';
        ctx.stroke();
      }
      x += length;
    }
  }
  const light = ctx.createRadialGradient(w * .48, h * .35, 0, w * .48, h * .35, w * .65);
  light.addColorStop(0, '#fff2cc52');
  light.addColorStop(.8, '#ffecd820');
  light.addColorStop(1, '#a04f1512');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
}

export const courtLines = `
  <path fill="#96501b22" fill-rule="evenodd" d="M0 0H1000V680H0Z M33 28H967V652H33Z"/>
  <path fill="#a862253d" d="M348 28H652V305H348Z"/>
  <g fill="none" stroke="#fffdfa" stroke-width="4" stroke-linejoin="round">
    <path d="M33 28H967V652H33Z M348 28V305H652V28 M87 28V175A418 401 0 0 0 913 175V28"/>
    <path d="M391 305A109 104 0 0 0 609 305 M419 652A81 64 0 0 1 581 652"/>
    <path d="M391 305A109 104 0 0 1 609 305" stroke-dasharray="17 13"/>
    <path d="M422 89V110A78 75 0 0 0 578 110V89"/>
    <path d="M33 482h27 M967 482h-27 M337 158h11 M337 209h11 M337 251h11 M337 289h11 M652 158h11 M652 209h11 M652 251h11 M652 289h11"/>
  </g>
  <g stroke-linecap="round">
    <path d="M500 30V79" stroke="#554636" stroke-width="10"/>
    <path d="M444 81H556" stroke="#5e4534" stroke-width="11"/>
    <path d="M444 80H556" stroke="#fff" stroke-width="7"/>
    <path d="M500 82v11" stroke="#cd511d" stroke-width="7"/>
    <circle cx="500" cy="109" r="17" stroke="#fff" stroke-width="7" fill="#fff2"/>
    <circle cx="500" cy="109" r="17" stroke="#ea5819" stroke-width="5" fill="none"/>
  </g>`;

export const basketball = `<circle r="17" fill="#ff8326" stroke="#48210f" stroke-width="2.4"/>
  <path d="M-17 0H17 M0 -17V17 M-12 -12Q-1 0 -12 12 M12 -12Q1 0 12 12" fill="none" stroke="#48210f" stroke-width="2.1" transform="rotate(32)"/>`;

export const colors = ['#2563eb', '#eb4149'];

export function pieces(step, small = false) {
  const players = step.players.map(([x, y], index) => `
    <g transform="translate(${x} ${y})" data-player="${index}">
      <circle r="29" fill="${colors[index < 3 ? 0 : 1]}" stroke="white" stroke-width="4"/>
      ${small ? '' : `<text y="10" text-anchor="middle" fill="white" font-size="29" font-family="Arial,sans-serif" font-weight="700">${index % 3 + 1}</text>`}
    </g>`).join('');
  if (small) return players;
  const [x, y] = ballPosition(step);
  return players + `<g data-ball transform="translate(${x} ${y})"><circle r="23" fill="transparent"/>${basketball}</g>`;
}

export function thumbnail(step) {
  return `<svg class="pb-thumb" viewBox="0 0 1000 680" aria-hidden="true">${courtLines}${pieces(step, true)}</svg>`;
}

export function marking({ type, points, bend }, index) {
  const [start, ...tail] = points;
  if (!tail.length) return '';
  const [x, y] = tail.at(-1);
  let [px, py] = points.at(-2);
  let d = 'M' + start.join(' ');
  if (isRoute(type) && points.length === 2) {
    [px, py] = routeGeometry(points, bend).control;
    d += ` Q${px} ${py} ${x} ${y}`;
  } else {
    // Preserve freehand annotations and routes from earlier saved plays.
    for (let i = 0; i < tail.length - 1; i++) {
      const [a, b] = tail[i], [c, e] = tail[i + 1];
      d += ` Q${a} ${b} ${(a + c) / 2} ${(b + e) / 2}`;
    }
    d += ` L${x} ${y}`;
  }
  const angle = Math.atan2(y - py, x - px) * 180 / Math.PI;
  const tip = type === 'pen' ? '' : `<path transform="translate(${x} ${y}) rotate(${angle})"
    d="${type === 'screen' ? 'M0 -16V16' : 'M-16 -10L0 0L-16 10'}"/>`;
  return `<g data-line="${index}" ${isRoute(type) ? 'data-route' : ''} fill="none" stroke="#262321" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="${d}" ${type === 'pass' ? 'stroke-dasharray="13 13"' : ''}/>${tip}
    <path d="${d}" stroke="transparent" stroke-width="28"/>
  </g>`;
}
