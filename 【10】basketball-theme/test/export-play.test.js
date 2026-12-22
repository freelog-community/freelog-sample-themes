import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlay } from '../src/model.js';
import { playFile } from '../src/export-play.js';

test('导出单条已保存的战术，完整保留所有步骤且不修改原始数据', async () => {
  const play = createPlay(true);
  play.title = '高位挡拆 / 第二套';
  play.steps[1].note = '等待掩护\n再切入 🏀';
  const original = structuredClone(play);
  const { filename, blob } = playFile(play);
  assert.equal(filename, '高位挡拆 _ 第二套.json');
  assert.match(blob.type, /^application\/json/);
  assert.deepEqual(JSON.parse(await blob.text()), original);
  assert.deepEqual(play, original);
});

test('下载名兼容中文、非法字符、系统保留名和已有扩展名', () => {
  for (const [title, expected] of [
    ['底线球', '底线球.json'], ['边线球.JSON', '边线球.json'],
    ['A:B?*', 'A_B__.json'], ['CON', '_CON.json'], ['...', '战术.json'],
  ]) {
    assert.equal(playFile({ title, steps: [] }).filename, expected);
  }
});
