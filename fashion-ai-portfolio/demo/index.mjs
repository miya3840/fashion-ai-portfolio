// ChatGPT支援で新規作成した参考デモ。チーム開発のオリジナルコードではない。
import { pathToFileURL } from 'node:url';

const endpoint = 'http://127.0.0.1:11434/api/generate';
const required = ['top', 'pants', 'shoes'];
const optional = ['outer', 'accessory'];
export const wardrobe = [
  { id: 't1', category: 'top', name: '白シャツ' },
  { id: 't2', category: 'top', name: '黒ニット' },
  { id: 'p1', category: 'pants', name: '黒スラックス' },
  { id: 'p2', category: 'pants', name: 'ブルーデニム' },
  { id: 's1', category: 'shoes', name: '白スニーカー' },
  { id: 's2', category: 'shoes', name: '黒ローファー' },
  { id: 'o1', category: 'outer', name: 'グレージャケット' },
];

export function validateProposal(result, clothes) {
  if (!result || !Array.isArray(result.itemIds) || typeof result.reason !== 'string' || !result.reason.trim()) {
    throw new Error('提案の形式が不正です');
  }
  const ids = result.itemIds;
  if (ids.length < 3 || ids.length > 5 || new Set(ids).size !== ids.length) {
    throw new Error('衣服の点数または重複が不正です');
  }
  const items = ids.map(id => {
    const item = clothes.find(c => c.id === id);
    if (!item) throw new Error('未登録の衣服が含まれています');
    return item;
  });
  for (const category of required) {
    if (items.filter(c => c.category === category).length !== 1) throw new Error(`必須カテゴリが不正です: ${category}`);
  }
  for (const category of optional) {
    if (items.filter(c => c.category === category).length > 1) throw new Error(`任意カテゴリが重複しています: ${category}`);
  }
  if (items.some(c => ![...required, ...optional].includes(c.category))) throw new Error('未対応カテゴリです');
  return { items, reason: result.reason.trim() };
}

export async function propose(clothes, conditions, fetcher = fetch) {
  const prompt = [
    'あなたはファッションコーディネート提案AIです。',
    '衣服リストにあるIDだけを使って1セット提案してください。',
    'top, pants, shoesは各1点必須。outer, accessoryは必要な場合のみ各1点。',
    'JSON形式のみ出力し、itemIds（IDの配列）とreason（日本語の理由）を返してください。',
    `条件: ${JSON.stringify(conditions)}`,
    `衣服: ${JSON.stringify(clothes)}`,
  ].join('\n');
  const response = await fetcher(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'qwen2.5:1.5b', prompt, stream: false, format: 'json' }),
    signal: AbortSignal.timeout(120000),
  });
  if (!response.ok) throw new Error(`Ollama APIエラー: ${response.status}`);
  const body = await response.json();
  if (typeof body.response !== 'string') throw new Error('Ollamaの応答形式が不正です');
  return validateProposal(JSON.parse(body.response), clothes);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await propose(wardrobe, { scene: '休日の外出', weather: '晴れ', temperatureC: 18 });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('提案できませんでした:', error.message);
    process.exitCode = 1;
  }
}
