import test from 'node:test';
import assert from 'node:assert/strict';
import { ballPosition, createPlay, finishRun, frameAt, moveTo, nextPhase, placeBall, startTime } from '../src/model.js';

test('新增步骤继承跑位落点、其余站位和球权，独立编辑，不带入标注', () => {
  const [first] = createPlay(true).steps;
  const second = nextPhase(first, 2);
  assert.deepEqual(second.players[0], first.lines.find(line => line.type === 'run').points.at(-1));
  assert.deepEqual(second.players.slice(1), first.players.slice(1));
  assert.equal(second.players.length, 6);
  assert.deepEqual(second.ball, first.ball);
  assert.deepEqual(second.lines, []);
  assert.equal(second.note, '');
  second.players[0][0] += 80;
  second.ball.owner = 3;
  assert.notEqual(second.players[0][0], first.players[0][0]);
  assert.equal(first.ball.owner, 0);
});

test('篮球吸附最近球员，远离球员时独立放置', () => {
  const [step] = createPlay().steps;
  const [x, y] = step.players[4];
  step.ball = placeBall(step.players, [x + 10,y]);
  assert.equal(step.ball.owner, 4);
  step.players[4][0] += 75;
  assert.deepEqual(ballPosition(step), [x + 75 + 27, y - 23]);
  step.ball = placeBall(step.players, [500, 108]);
  assert.deepEqual(ballPosition(step), [500,108]);
});

test('可变时长的步骤边界、末步跑位和无跑位线时原地停留', () => {
  const { steps } = createPlay(true);
  steps[0].duration = 1.5;
  assert.equal(startTime(steps, 4), 7.5);
  assert.equal(frameAt(steps, 1.49).index, 0);
  assert.equal(frameAt(steps, 1.5).index, 1);
  assert.equal(frameAt(steps, 5.5).step, steps[3]);
  assert.deepEqual(frameAt(steps, 7.5).step.players[2], [501,91]);
  steps[3].lines = [];
  assert.equal(frameAt(steps, 7.5).step, steps[3]);
  assert.equal(frameAt([steps[3]], 1).step, steps[3]);
});

test('单步持球人沿弧线跑位，调整弧度或擦除后重新计算，进度条可反复定位', () => {
  const { steps } = createPlay();
  const first = steps[0];
  const line = { type:'run', points:[[475,550],[675,550]], bend:60 };
  first.lines.push(line);
  const mid = () => frameAt(steps, 1.22).step;
  const saved = structuredClone(first);
  assert.deepEqual(mid().players[0], [575,610]);
  assert.deepEqual(ballPosition(mid()), [602,587]);
  assert.deepEqual(frameAt(steps, 2).step.players[0], [675,550]);
  assert.deepEqual(mid().players[0], [575,610]);
  assert.deepEqual(first, saved);
  line.bend = -60;
  assert.deepEqual(mid().players[0], [575,490]);
  first.lines = [];
  assert.deepEqual(mid().players, first.players);
});

test('多人同时沿线跑动，防守延迟，未绑定的标注与传球线不触发跑位', () => {
  const [first] = createPlay().steps;
  first.lines.push(
    {type:'run', points:[[475,550],[675,550]], bend:60},
    {type:'run', points:[[469,459],[669,459]], bend:-50},
    {type:'run', points:[[50,50],[200,100]]},
    {type:'pass', points:[[825,275],[675,550]]},
  );
  const second = nextPhase(first, 2);
  const steps = [first, second];
  const early = frameAt(steps, 0.6).step.players;
  assert.ok(early[0][0] > 475);
  assert.deepEqual(early[3], first.players[3]);
  const mid = frameAt(steps, 1.22).step.players;
  assert.deepEqual(mid[0], [575,610]);
  assert.ok(mid[3][1] < 420);
  assert.deepEqual(second.players, [[675,550],[825,275],[218,350],[669,459],[751,240],[298,313]]);
});

test('重画更新继承的下一步，手动站位保留，移动球员时路线起点跟随', () => {
  const [first] = createPlay().steps;
  const second = nextPhase(first, 2);
  function draw(x) {
    first.lines.push({type:'run', player:0, points:[[475,550],[x,550]]});
    finishRun(first, second);
  }
  draw(575);
  draw(625);
  assert.equal(first.lines.length, 1);
  assert.deepEqual(second.players[0], [625,550]);
  moveTo(second, 0, [675,450]);
  draw(675);
  assert.deepEqual(second.players[0], [675,450]);
  assert.deepEqual(frameAt([first,second], 1.22).step.players[0], [625,550]);
  moveTo(first, 0, [415,520]);
  assert.deepEqual(first.lines[0].points, [[415,520],[675,550]]);
});

test('回放插值同时移动球和球员，不修改战术原稿', () => {
  const { steps } = createPlay(true);
  const saved = structuredClone(steps);
  const { step } = frameAt(steps, 5.22);
  const midpoint = (a,b) => a.map((v,i) => (v + b[i]) / 2);
  const close = (a,b) => a.every((v,i) => Math.abs(v - b[i]) < 1e-6);
  assert.ok(close(step.players[0], midpoint(steps[2].players[0], steps[3].players[0])));
  assert.ok(close(ballPosition(step), midpoint(ballPosition(steps[2]), ballPosition(steps[3]))));
  assert.deepEqual(steps, saved);
});
