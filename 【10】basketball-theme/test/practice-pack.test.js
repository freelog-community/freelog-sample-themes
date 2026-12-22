import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { ballPosition, frameAt, startTime } from '../src/model.js';
import { distance, PLAYER_RADIUS } from '../src/geometry.js';
import { decodePlay } from '../src/online.js';
import { practicePackVersion, updatePracticePack } from '../src/practice-pack.js';

const dir = new URL('../plays/', import.meta.url);
const library = await Promise.all((await readdir(dir))
  .filter(name => name.endsWith('.json'))
  .map(async name => decodePlay(await readFile(new URL(name, dir), 'utf8'))));
const pack = library.filter(p => /三分$|^西班牙挡拆|^连续双挡/.test(p.title));
const pickAndRoll = await updatePracticePack([], pack, 6);

test('三分战术在实际三分线附近出手，常速回合为 20 秒', () => {
  // In courtLines the arc joins (87,175) and (913,175). The centre of
  // the small SVG arc is above the chord, not at the endpoints' height.
  const cy = 175 - 401 * Math.sqrt(1 - (413 / 418) ** 2);
  assert.equal(pack.length, 28);
  for (const { title, steps } of pack) {
    const shot = steps.at(-2);
    const [x, y] = shot.players[shot.ball.owner];
    const outside = y <= 175 ? Math.abs(x - 500) - 413
      : 401 * (Math.hypot((x - 500) / 418, (y - cy) / 401) - 1);
    assert.ok(outside >= 12 && outside <= PLAYER_RADIUS + 8, title);
    assert.ok(y + PLAYER_RADIUS < 652 - 64, title);
    assert.equal(startTime(steps, steps.length), 20);
    assert.deepEqual(shot.lines.find(l => l.type === 'pass').points, [ballPosition(shot), [500,109]]);
    assert.deepEqual(ballPosition(frameAt(steps, 20).step), [500,109]);
  }
});

test('本地战术接球或急停后直接出手，三分离手时追防仍有距离', () => {
  for (const { title, steps } of library) {
    const shot = steps.at(-2);
    const shooter = shot.ball.owner;
    const previous = steps.at(-3);
    if (previous.ball.owner === shooter) {
      // A pull-up follows a real move, not a separate stationary waiting step.
      assert.ok(distance(previous.players[shooter], shot.players[shooter]) > 2 * PLAYER_RADIUS, title);
    } else {
      assert.ok(previous.lines.some(l => l.type === 'pass'), title);
    }
    const start = startTime(steps, steps.length - 2);
    const release = frameAt(steps, start + 0.5).step;
    assert.ok(distance(ballPosition(release), ballPosition(shot)) > 1, title);
    if (pack.some(p => p.steps === steps)) {
      for (const defender of release.players.slice(3)) {
        assert.ok(distance(defender, release.players[shooter]) >= 4.5 * PLAYER_RADIUS, title);
      }
    }
  }
});

test('出手时机升级不恢复已删除的战术，不覆盖同名改动', async () => {
  const edited = structuredClone(library);
  for (const play of edited) play.steps[0].note += '自定站位';
  assert.deepEqual(await updatePracticePack([], library, 5), pickAndRoll);
  assert.deepEqual(await updatePracticePack(edited, library, 5), edited);
});

test('分批追加三分战术，保留同名修改和删除记录', async () => {
  const fresh = await updatePracticePack([], pack);
  assert.equal(fresh.length, 26);
  const additions = await updatePracticePack([], pack, 2);
  assert.equal(additions.length, 22);
  assert.deepEqual(await updatePracticePack([], pack, 1), additions);
  const latest = await updatePracticePack([], pack, 3);
  assert.equal(latest.length, 18);
  assert.deepEqual(await updatePracticePack([], pack, practicePackVersion), []);
  const edited = structuredClone(additions[0]);
  edited.steps[0].note = '我自己的跑位安排';
  for (const [version, count] of [26, 22, 22, 18, 10, 10, 10].entries()) {
    const result = await updatePracticePack([edited], pack, version);
    assert.equal(result.length, count);
    assert.deepEqual(result.find(p => p.title === edited.title), edited);
  }
  const old = fresh.filter(p => !additions.includes(p));
  const custom = { title:'自编战术', steps:[] };
  const saved = [custom, ...old.slice(1)];
  assert.deepEqual(await updatePracticePack(saved, pack, 2), [...additions, ...saved]);
  const previous = [custom, ...fresh.filter(p => !latest.includes(p)).slice(1)];
  const upgraded = await updatePracticePack(previous, pack, 3);
  assert.deepEqual(upgraded, [...latest, ...previous]);
  assert.deepEqual(await updatePracticePack(upgraded, pack, 3), upgraded);
});

test('空侧挡拆过挡即投，红 1 绕挡追上前球已离手', () => {
  const { steps } = pack.find(p => p.title === '空侧挡拆 · 左弧急停三分');
  const screen = steps.findIndex(s => s.lines.some(l => l.type === 'screen'));
  assert.ok(screen >= 0);
  const shot = steps[screen + 1];
  assert.equal(shot.ball.owner, 0);
  assert.deepEqual(shot.lines.find(l => l.type === 'pass').points.at(-1), [500,109]);
  const stop = startTime(steps, screen + 1);
  const release = frameAt(steps, stop + 0.5).step;
  assert.deepEqual(release.players[0], shot.players[0]);
  assert.ok(distance(ballPosition(release), ballPosition(shot)) > 10);
  assert.ok(distance(release.players[0], release.players[3]) > 5 * PLAYER_RADIUS);
});

test('左弧出手时机修正保留已删除和手动修改的战术', async () => {
  const edited = structuredClone(pack.find(p => p.title === '空侧挡拆 · 左弧急停三分'));
  edited.steps[4].note = '先看顺下';
  assert.deepEqual(await updatePracticePack([], pack, 4), pickAndRoll);
  assert.deepEqual(await updatePracticePack([edited], pack, 4), [...pickAndRoll, edited]);
});

test('十套短挡拆每套 5 至 6 步，持球人借挡，三名球员均有终结机会', () => {
  assert.equal(pickAndRoll.length, 10);
  assert.deepEqual(new Set(pickAndRoll.map(p => p.steps.at(-2).ball.owner)), new Set([0,1,2]));
  for (const {title, steps} of pickAndRoll) {
    assert.ok([5,6].includes(steps.length), title);
    const i = steps.findIndex(s => s.lines.some(l => l.type === 'screen'));
    assert.ok(i >= 0 && i < steps.length - 2, title);
    const { ball, lines, duration, players } = steps[i];
    const spot = lines.find(l => l.type === 'screen').points[0];
    assert.equal(steps[i + 1].ball.owner, ball.owner, title);
    assert.ok(distance(players[ball.owner], spot) > 3 * PLAYER_RADIUS, title);
    let closest = Infinity;
    for (let k = 1; k < 60; k++) {
      const frame = frameAt(steps, startTime(steps, i) + k * duration / 60).step;
      closest = Math.min(closest, distance(frame.players[ball.owner], spot));
    }
    assert.ok(closest < 3 * PLAYER_RADIUS, title);
  }
});

test('两批短战术的步数符合要求，掩护人站稳后队友贴近绕过', async () => {
  const plays = await updatePracticePack([], pack, 3);
  const earlier = plays.filter(p => !pickAndRoll.includes(p));
  assert.deepEqual(earlier.map(p => p.steps.length).sort(), [6,6,7,7,7,8,8,8]);
  for (const {title, steps} of plays) {
    let screens = 0;
    for (const [i, step] of steps.entries()) {
      for (const line of step.lines.filter(l => l.type === 'screen')) {
        screens++;
        const spot = line.points[0];
        const setter = step.players.findIndex(p => distance(p, spot) === 0);
        assert.ok(setter >= 0 && setter < 3, title);
        assert.deepEqual(steps[i + 1].players[setter], spot, title);
        let teammate = Infinity, defender = Infinity;
        for (let k = 0; k <= 60; k++) {
          const {players} = frameAt(steps, startTime(steps, i) + k * step.duration / 60).step;
          players.forEach((p, j) => {
            if (j >= 3) defender = Math.min(defender, distance(p, spot));
            else if (j !== setter) teammate = Math.min(teammate, distance(p, spot));
          });
        }
        assert.ok(teammate < 3 * PLAYER_RADIUS && defender < 3 * PLAYER_RADIUS, title);
      }
    }
    assert.ok(screens > 0, title);
  }
});

test('新增三分战术每步都有备注，跑位和传球落点衔接下一步', async () => {
  for (const {title, steps} of await updatePracticePack([], pack, 2)) {
    for (const [i, step] of steps.entries()) {
      assert.ok(step.note.trim(), title);
      const next = steps[i + 1];
      for (const line of step.lines) {
        if (line.type === 'run') assert.deepEqual(line.points.at(-1), next.players[line.player], title);
        if (line.type === 'pass') assert.deepEqual(line.points, [ballPosition(step), ballPosition(next)], title);
      }
    }
  }
});
