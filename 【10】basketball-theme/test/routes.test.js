import test from 'node:test';
import assert from 'node:assert/strict';
import { marking } from '../src/court.js';
import { routeGeometry, fitBend, dragBend } from '../src/routes.js';

test('合并手绘抖动，拟合单条弧线，接近直线时自动拉直', () => {
  const points = [[100,200], [150,229], [200,241], [250,229], [300,200]];
  assert.ok(Math.abs(fitBend(points) - 40) < 1);
  assert.equal(fitBend([[100,200],[150,199],[201,202],[300,200]]), 0);
  assert.equal(fitBend([[100,200],[100,200]]), 0);
});

test('调整弧线时两端固定，可反向弯曲、拉直，沿线方向拖动不改变弧度', () => {
  const line = { points:[[300,100],[300,300]], bend:60 };
  assert.deepEqual(routeGeometry(line.points, line.bend).middle, [240,200]);
  assert.equal(dragBend(line,0,85), 60);
  assert.equal(dragBend(line,60,0), 0);
  assert.equal(dragBend(line,100,0), -40);
  assert.deepEqual(line.points, [[300,100],[300,300]]);
});

test('斜向路线大幅弯曲后仍在球场内', () => {
  const points = [[950,70],[180,580]];
  for (const d of [-1000,1000]) {
    const bend = dragBend({ points }, d, d);
    const { control } = routeGeometry(points,bend);
    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      const [x,y] = control.map((c,j) => (1-t)**2 * points[0][j] + 2*t*(1-t)*c + t**2 * points[1][j]);
      assert.ok(x >= 0 && x <= 1000 && y >= 0 && y <= 680);
    }
  }
});

test('跑位和传球箭头沿曲线终点切线，只有传球用虚线', () => {
  for (const type of ['run','pass']) {
    const svg = marking({ type, points:[[100,200],[300,200]], bend:50 }, 0);
    assert.ok(svg.includes('M100 200 Q200 300 300 200'));
    assert.ok(svg.includes('translate(300 200) rotate(-45)'));
    assert.equal(svg.includes('stroke-dasharray'), type === 'pass');
  }
});

test('旧战术、画笔与掩护线的既有画法不变', () => {
  const points = [[100,100],[120,140],[135,170]];
  for (const type of ['run','pen']) {
    assert.ok(marking({type,points}, 0).includes('M100 100 Q120 140 127.5 155 L135 170'));
  }
  assert.ok(marking({type:'screen',points:points.slice(0,2)}, 1).includes('M100 100 L120 140'));
});
