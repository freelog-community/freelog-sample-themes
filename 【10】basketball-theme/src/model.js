import { WIDTH, clamp, movingPlayers } from './motion.js';
export { WIDTH, HEIGHT, clamp } from './motion.js';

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
      { type: 'run', points: [[437, 547], [364, 535], [325, 505], [304, 465], [301, 417]] },
      { type: 'pass', points: [[515, 525], [789, 304]] },
    ];
    steps.push(
      phase('上提掩护', [[336, 492], [848, 220], [406, 441], [471, 440], [770, 211], [353, 339]], 0, [
        { type: 'run', points: [[311, 463], [264, 405], [255, 328], [275, 272]] },
        { type: 'run', points: [[432, 412], [495, 352], [527, 276]] },
      ], '3 号站稳掩护，1 号贴着掩护向左侧突破。'),
      phase('顺下传球', [[269, 260], [852, 167], [525, 286], [384, 326], [739, 178], [340, 213]], 0, [
        { type: 'pass', points: [[310, 246], [483, 215]] },
        { type: 'run', points: [[525, 247], [511, 174]] },
      ], '防守收缩时，1 号将球传到篮下，3 号顺下接球。'),
      phase('篮下终结', [[228, 185], [840, 181], [504, 163], [427, 240], [695, 179], [338, 155]], 2,
        [{ type: 'run', points: [[501, 129], [501, 91]] }], '3 号接球完成终结，2 号在弱侧保持接应。'),
    );
  }
  return { title: example ? '高位挡拆' : '未命名战术', steps };
}

export function nextPhase(step, number) {
  return { ...structuredClone(step), name: '步骤 ' + number, lines: [], note: '' };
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
  const target = steps[index + 1];
  const progress = clamp(time / step.duration, 0, 1);
  if (!target || !progress) return { index, step, opacity: 1 };

  // Leave time to read each diagram before moving into the next formation.
  const t = clamp((progress - 0.22) / 0.78, 0, 1);
  const eased = t * t * (3 - 2 * t);
  const mix = (a, b) => a.map((v, i) => v + (b[i] - v) * eased);
  const players = movingPlayers(step.players, target.players, step.duration * 0.78, t);
  const ball = step.ball.owner != null && step.ball.owner === target.ball.owner
    ? step.ball
    : { position: mix(ballPosition(step), ballPosition(target)) };
  return { index, step: { ...step, players, ball }, opacity: Math.max(0, 1 - t * 2) };
}
