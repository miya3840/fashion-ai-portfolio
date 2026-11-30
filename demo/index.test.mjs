import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProposal, propose, wardrobe } from './index.mjs';
const good = { itemIds: ['t1', 'p1', 's1'], reason: 'シンプルな組み合わせ' };
test('有効な3点を受理する', () => assert.equal(validateProposal(good, wardrobe).items.length, 3));
test('存在しないIDを拒否する', () => assert.throws(() => validateProposal({ ...good, itemIds: ['unknown', 'p1', 's1'] }, wardrobe)));
test('カテゴリ不足を拒否する', () => assert.throws(() => validateProposal({ ...good, itemIds: ['t1', 't2', 's1'] }, wardrobe)));
test('ID重複を拒否する', () => assert.throws(() => validateProposal({ ...good, itemIds: ['t1', 'p1', 's1', 's1'] }, wardrobe)));
test('モックOllamaと連携する', async () => {
  const result = await propose(wardrobe, { scene: '休日' }, async (url, options) => {
    assert.equal(url, 'http://127.0.0.1:11434/api/generate');
    assert.equal(JSON.parse(options.body).format, 'json');
    return { ok: true, json: async () => ({ response: JSON.stringify(good) }) };
  });
  assert.equal(result.items[0].name, '白シャツ');
});
test('HTTPエラーを拒否する', async () => assert.rejects(() => propose(wardrobe, {}, async () => ({ ok: false, status: 500 }))));
test('不正JSONを拒否する', async () => assert.rejects(() => propose(wardrobe, {}, async () => ({ ok: true, json: async () => ({ response: 'not JSON' }) }))));
