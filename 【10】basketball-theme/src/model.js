import { WIDTH, clamp, distance } from './geometry.js';
import { movingPlayers, spacePlayers } from './motion.js';
import { runLines, runnerAt } from './routes.js';
export { WIDTH, HEIGHT, clamp } from './geometry.js';

function phase(name, players, owner, lines = [], note = '') {
  return { name, players, ball: { owner }, lines, note, duration: 2 };
}

export function createPlay(example = false) {
  const start = [[475, 550], [825, 275], [218, 350], [469, 459], [751, 240], [298, 313]];
  const steps = [phase('初始站位', start, 0)];
  if (example) {
    steps[0].note = '1 号弧顶持球，2 号拉开空间，3 号上提为 1 号做掩护。';
    steps[0].lines = [
      { type: 'screen', points: [[248, 364], [405, 451]] },
      { type: 'run', points: [[437, 547], [364, 535], [336, 492]] },
      { type: 'pass', points: [[515, 525], [789, 304]] },
    ];
    steps.push(
      phase('上提掩护', [[336, 492], [848, 220], [406, 441], [471, 440], [770, 211], [353, 339]], 0, [
        { type: 'run', points: [[311, 463], [264, 405], [255, 328], [269, 260]] },
        { type: 'run', points: [[432, 412], [495, 352], [525, 286]] },
      ], '3 号站稳掩护，1 号贴着掩护向左侧突破。'),
      phase('顺下传球', [[269, 260], [852, 167], [525, 286], [384, 326], [739, 178], [340, 213]], 0, [
        { type: 'pass', points: [[310, 246], [483, 215]] },
        { type: 'run', points: [[525, 247], [504, 163]] },
      ], '防守收缩时，1 号将球传到篮下，3 号顺下接球。'),
      phase('篮下终结', [[228, 185], [840, 181], [504, 163], [427, 240], [695, 179], [338, 155]], 2,
        [{ type: 'run', points: [[501, 129], [501, 91]] }], '3 号接球完成终结，2 号在弱侧保持接应。'),
    );
  }
  return { title: example ? '高位挡拆' : '未命名战术', steps };
}

// Place stationary players first so an occupied arrow tip only moves the runner.
function finishRuns(players, runs) {
  const order = players.map((_, i) => i).sort((a, b) => Number(!!runs[a]) - Number(!!runs[b]));
  const placed = spacePlayers(order.map(i => runs[i]?.points.at(-1) ?? players[i]));
  const result = [];
  order.forEach((i, k) => result[i] = placed[k]);
  return result;
}

export function nextPhase(step, number) {
  return { ...structuredClone(step), name: '步骤 ' + number, lines: [], note: '',
    players:finishRuns(step.players, runLines(step)) };
}

export function moveTo(step, player, position) {
  for (const line of step.lines) {
    if (line.type !== 'run') continue;
    const owner = 'player' in line ? line.player : runnerAt(step.players, line.points[0]);
    if (owner === player) {
      line.player = player;
      line.points[0] = [...position];
    }
  }
  step.players[player] = position;
}

// A new run replaces this player's previous arrow. Only advance an inherited
// next position, never an independently arranged destination.
export function finishRun(step, next) {
  const line = step.lines.at(-1);
  const player = line.player;
  if (player == null) return;
  const previous = step.lines.slice(0, -1);
  const old = runLines({ ...step, lines:previous })[player];
  if (old) step.lines.splice(step.lines.indexOf(old), 1);
  if (!next) return;
  const destination = next.players[player];
  if (distance(destination, step.players[player]) > 1e-6 &&
      (!old || distance(destination, old.points.at(-1)) > 1e-6)) return;
  const runs = [];
  runs[player] = line;
  moveTo(next, player, finishRuns(next.players, runs)[player]);
}

export function ballPosition({ players, ball }) {
  if (ball.owner == null) return ball.position;
  const [x, y] = players[ball.owner];
  return [x + (x > WIDTH - 50 ? -27 : 27), y + (y < 47 ? 23 : -23)];
}

export function placeBall(players, position) {
  let best = 46;
  let owner = null;
  players.forEach(([x, y], index) => {
    const distance = Math.hypot(x - position[0], y - position[1]);
    if (distance < best) {
      best = distance;
      owner = index;
    }
  });
  return owner == null ? { position } : { owner };
}

export function startTime(steps, index) {
  return steps.slice(0, index).reduce((total, step) => total + step.duration, 0);
}

export function frameAt(steps, time) {
  let index = 0;
  while (index < steps.length - 1 && time >= steps[index].duration) {
    time -= steps[index++].duration;
  }
  const step = steps[index];
  const progress = clamp(time / step.duration, 0, 1);
  if (!progress) return { index, step, opacity: 1 };
  const runs = runLines(step);
  let target = steps[index + 1];
  if (!target) {
    if (!runs.length) return { index, step, opacity: 1 };
    target = { players:finishRuns(step.players, runs), ball:step.ball };
  }

  // Leave time to read each diagram before moving into the next formation.
  const t = clamp((progress - 0.22) / 0.78, 0, 1);
  const eased = t * t * (3 - 2 * t);
  const mix = (a, b) => a.map((v, i) => v + (b[i] - v) * eased);
  const players = movingPlayers(step.players, target.players, step.duration * 0.78, t, runs);
  const ball = step.ball.owner != null && step.ball.owner === target.ball.owner
    ? step.ball
    : { position: mix(ballPosition(step), ballPosition(target)) };
  return { index, step: { ...step, players, ball }, opacity: Math.max(0, 1 - t * 2) };
}
