import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlay, frameAt, ballPosition, nextPhase } from '../src/model.js';
import { WIDTH, HEIGHT, PLAYER_RADIUS, SPACING, dragPlayer, spacePlayers } from '../src/motion.js';

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const start = [[150,300],[500,150],[300,500],[850,300],[500,500],[700,150]];
const stepsFor = (from, to, duration = 2) => [from, to].map(players => ({
  players, duration, lines:[], ball:{owner:0},
}));

function assertClear(players) {
  players.forEach(([x, y], i) => {
    assert.ok(x >= PLAYER_RADIUS - 1e-6 && x <= WIDTH - PLAYER_RADIUS + 1e-6);
    assert.ok(y >= PLAYER_RADIUS - 1e-6 && y <= HEIGHT - PLAYER_RADIUS + 1e-6);
    for (let j = 0; j < i; j++) {
      assert.ok(distance(players[i], players[j]) >= SPACING - 1e-5, `球员 ${i} 和 ${j} 间距小于半径`);
    }
  });
}

function checkTransition(steps) {
  const saved = structuredClone(steps);
  let previous = steps[0].players;
  for (let k = 0; k <= 600; k++) {
    const { step } = frameAt(steps, steps[0].duration * k / 600);
    assertClear(step.players);
    step.players.forEach((p,i) => assert.ok(distance(p, previous[i]) < 12, '移动出现跳变'));
    previous = step.players;
  }
  assert.deepEqual(previous, steps[1].players);
  assert.deepEqual(steps, saved);
}

test('从不同方向贴近时，球员外圈恰好经过另一名球员的圆心', () => {
  assert.equal(PLAYER_RADIUS, 32);
  assert.equal(SPACING, PLAYER_RADIUS);
  const center = [500,300];
  for (const from of [[300,300],[500,450],[620,140]]) {
    const contact = dragPlayer([from, center], 0, center);
    assert.ok(Math.abs(distance(contact, center) - PLAYER_RADIUS) < 1e-6);
    assert.deepEqual(spacePlayers([contact, center]), [contact, center]);
  }
  assert.deepEqual(spacePlayers([center, [531,300]]), [center, [532,300]]);
});

test('圆心间距恰好为一个半径时，拖动、回放和载入均不避让', () => {
  const from = structuredClone(start);
  from[3] = [500,332];
  const end = [850,300];
  assert.deepEqual(dragPlayer(from, 0, end), end);
  const middle = frameAt(stepsFor(from, [end, ...from.slice(1)]), 1.22).step.players;
  assert.ok(distance(middle[0], [500,300]) < 1e-6);
  assert.deepEqual(middle[3], from[3]);
  assert.deepEqual(spacePlayers(middle), middle);
});

test('快速拖动也无法穿过队友或对手，可沿切线绕过', () => {
  const players = structuredClone(start);
  players[0] = dragPlayer(players, 0, [965,300]);
  assert.ok(distance(players[0], [850 - SPACING,300]) < 1e-6);
  players[0] = dragPlayer(players, 0, [850,350]);
  assert.ok(players[0][1] > 300);
  assertClear(players);
  assert.deepEqual(players.slice(1), start.slice(1));
  assert.ok(distance(dragPlayer(start, 2, [700,500]), [500 - SPACING,500]) < 1e-6);
});

test('旧草稿六人同位时保留第一个进攻球员，其他人留在场内并分开', () => {
  for (const pos of [[32,32],[500,340],[968,648]]) {
    const repaired = spacePlayers(Array(6).fill(pos));
    assert.deepEqual(repaired[0], pos);
    assertClear(repaired);
    assert.deepEqual(spacePlayers(repaired), repaired);
  }
});

test('默认防守延迟 0.2 秒，短步骤按移动时长缩短，两队按时到位', () => {
  const end = start.map(([x,y]) => [x+50,y]);
  for (const duration of [0.5,2,5]) {
    const steps = stepsFor(start, end, duration);
    const moveStart = duration * 0.22;
    const lag = Math.min(0.2, duration * 0.78 * 0.2);
    const early = frameAt(steps, moveStart + lag * 0.99).step.players;
    assert.ok(early[0][0] > start[0][0]);
    assert.deepEqual(early.slice(3), start.slice(3));
    const later = frameAt(steps, moveStart + lag + 0.03).step.players;
    assert.ok(later[3][0] > start[3][0]);
    assert.deepEqual(frameAt(steps, duration).step.players, end);
  }
});

test('持球人绕过静止球员时篮球跟随，反复拖动进度条结果一致', () => {
  const from = structuredClone(start);
  from[3] = [500,300];
  const steps = stepsFor(from, [[850,300],...from.slice(1)]);
  const middle = frameAt(steps, 1.22).step;
  assert.ok(Math.abs(middle.players[0][1] - 300) >= SPACING - 1e-5);
  assert.deepEqual(middle.players[3], from[3]);
  assert.deepEqual(ballPosition(middle), ballPosition({ players:middle.players, ball:{owner:0} }));
  checkTransition(steps);
  assert.deepEqual(frameAt(steps, 1.22).step, middle);
});

test('高位假档后拆第 6 到 7 步：3 号绕过狭缝，其余五人和篮球原地不动', () => {
  const from = [[302,498],[547,513],[606,441],[512,420],[678,415],[315,381]];
  const to = structuredClone(from);
  to[2] = [419,460];
  const steps = stepsFor(from, to);
  checkTransition(steps);
  let previous = from[2];
  let length = 0;
  for (let k = 0; k <= 200; k++) {
    const { step } = frameAt(steps, k / 100);
    step.players.forEach((p, i) => {
      if (i !== 2) assert.deepEqual(p, from[i]);
    });
    assert.deepEqual(ballPosition(step), [329,475]);
    length += distance(previous, step.players[2]);
    previous = step.players[2];
  }
  assert.ok(length < 300, '3 号应就近绕行');
});

test('迎面换位、边线、多人穿插和角落密集换位时全程分离', () => {
  for (const y of [32,300,648]) {
    const from = structuredClone(start);
    from[0][1] = from[3][1] = y;
    const to = structuredClone(from);
    [to[0], to[3]] = [from[3], from[0]];
    checkTransition(stepsFor(from,to));
  }
  const corner = [[32,32],[96,32],[160,32],[32,96],[96,96],[160,96]];
  for (const from of [start,corner]) checkTransition(stepsFor(from, [...from].reverse()));
  const { steps } = createPlay(true);
  for (let i = 1; i < steps.length; i++) checkTransition(steps.slice(i-1,i+1));
});

test('跑位弧线经过防守球员时只让跑位者避让，落点被占用时保持最小间距', () => {
  const from = structuredClone(start);
  from[3] = [500,400];
  for (const end of [[850,300], from[3]]) {
    const [step] = stepsFor(from, from);
    step.lines = [{ type:'run', player:0, points:[from[0],end], bend:100 }];
    const steps = [step, nextPhase(step, 2)];
    checkTransition(steps);
    const middle = frameAt(steps, 1.22).step.players;
    assert.deepEqual(middle.slice(1), from.slice(1));
    assert.deepEqual(steps[1].players.slice(1), from.slice(1));
    if (end === from[3]) {
      assert.ok(Math.abs(distance(steps[1].players[0], end) - SPACING) < 1e-6);
    } else {
      assert.ok(middle[0][1] > 350, '避让后仍应保留跑位弧度');
      assert.deepEqual(steps[1].players[0], end);
    }
  }
});
