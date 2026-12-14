import test from 'node:test';
import assert from 'node:assert/strict';
import { ballPosition, createPlay, frameAt, nextPhase, placeBall, startTime } from '../src/model.js';

test('新增步骤继承站位与球权，独立编辑，不带入标注', () => {
  const [first] = createPlay(true).steps;
  const second = nextPhase(first, 2);
  assert.deepEqual(second.players, first.players);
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

test('可变时长的步骤边界、最后一步停留和单步回放', () => {
  const { steps } = createPlay(true);
  steps[0].duration = 1.5;
  assert.equal(startTime(steps, 4), 7.5);
  assert.equal(frameAt(steps, 1.49).index, 0);
  assert.equal(frameAt(steps, 1.5).index, 1);
  assert.equal(frameAt(steps, 5.5).step, steps[3]);
  assert.equal(frameAt(steps, 7.5).step, steps[3]);
  assert.equal(frameAt([steps[0]], 1).step, steps[0]);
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
