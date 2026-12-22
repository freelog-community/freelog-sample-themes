import { WIDTH, HEIGHT } from './geometry.js';

const pageSize = 48;
function payload(response) {
  const body = response?.data;
  if (!body || body.errCode || body.data == null) throw Error('无法读取 Freelog 数据，请重试。');
  return body.data;
}

async function pages(fetchPage, signal) {
  const rows = [];
  for (;;) {
    signal?.throwIfAborted();
    const page = payload(await fetchPage({ skip:rows.length, limit:pageSize }));
    signal?.throwIfAborted();
    const items = Array.isArray(page) ? page : page.dataList;
    if (!Array.isArray(items)) throw Error('展品列表格式异常。');
    if (!items.length) break;
    rows.push(...items);
    if (page.totalItem != null ? rows.length >= page.totalItem : items.length < pageSize) break;
  }
  return rows;
}

function coverUrl(...sources) {
  for (const source of sources.flat()) {
    if (typeof source !== 'string') continue;
    const url = source.trim().replace(/^\/\//, 'https://');
    if (!/^https?:\/\//i.test(url) || /\/static\/default_cover\.png(?:[?#]|$)/i.test(url)) continue;
    return url;
  }
  return '';
}

function presentation(row, parent) {
  const intro = [row.itemIntro, row.exhibitIntro, row.articleInfo?.intro]
    .find(text => typeof text === 'string' && text.trim());
  return {
    intro:intro?.trim() || '',
    cover:coverUrl(row.coverImages, row.articleInfo?.coverImages, parent?.cover),
  };
}

function entry(row, parent) {
  const info = row.articleInfo;
  if (!info || info.status === 2 || row.onlineStatus === 0) return;
  const collection = !parent && ([4,5].includes(Number(row.exhibitSubjectType)) || [2,3].includes(Number(info.articleType)));
  if (parent ? !row.itemId : !row.exhibitId) return;
  const type = info.resourceType;
  const leaf = String((Array.isArray(type) ? type.at(-1) : type) ?? '').trim();
  const json = /^(?:application\/)?json(?:文件|数据)?$/i.test(leaf);
  const playCollection = collection && (!leaf || /^(?:合集|混合|混合合集|演示作品集)$/.test(leaf));
  if (!json && leaf !== '体育战术演示' && !playCollection) return;
  return {
    id:parent?.id || row.exhibitId, itemId:row.itemId, collection,
    title:row.itemTitle || row.exhibitTitle || row.exhibitName || info.articleName || '未命名战术',
    author:info.articleOwnerName || parent?.author || '',
    parent,
    tags:Array.isArray(row.tags) ? row.tags : [],
    ...presentation(row, parent),
  };
}

// A paginated list may omit display metadata. Batch the lookup alongside
// authorization, without fetching any JSON files or replacing item metadata.
async function fillPresentation(sdk, batch) {
  if (!sdk.getExhibitListById || batch[0].itemId) return;
  const missing = batch.filter(item => !item.cover || !item.intro);
  if (!missing.length) return;
  const exhibitIds = missing.map(item => item.id).join(',');
  const rows = payload(await sdk.getExhibitListById({ exhibitIds, isLoadVersionProperty:1 }));
  for (const item of missing) {
    const row = rows.find(r => r.exhibitId === item.id);
    if (!row) continue;
    const detail = presentation(row);
    item.intro ||= detail.intro;
    item.cover ||= detail.cover;
  }
}

export function access(row) {
  if (!row) return 'unknown';
  if (row.defaulterIdentityType === 4) return 'locked';
  if (row.defaulterIdentityType) return 'unavailable';
  if (row.isAuth === false) return 'locked';
  return row.isAuth === true || row.defaulterIdentityType === 0 ? 'ready' : 'unknown';
}

async function statuses(sdk, rows) {
  const ids = rows.map(r => r.itemId || r.id).join(',');
  const sub = rows[0].itemId;
  const response = sub ? await sdk.getCollectionSubAuthStatus(rows[0].id, { itemIds:ids })
    : await sdk.getExhibitAuthStatus(ids);
  const results = payload(response);
  return rows.map(item => access(results.find(r => sub ? r.itemId === item.itemId : r.exhibitId === item.id)));
}

async function signedItems(sdk, items, signal) {
  const userId = sdk.getCurrentUser?.()?.userId;
  const signedIds = new Set(payload(await sdk.getSignStatistics({ keywords:'' })).map(r => r.subjectId));
  // Sign statistics can omit contracts returned by exhibit details. Playback
  // permission alone is not evidence that the current user signed a contract.
  if (userId != null && sdk.getExhibitById) {
    const missing = items.filter(item => !signedIds.has(item.id));
    const concurrency = 4;
    let failed = false;
    for (let i = 0; i < missing.length; i += concurrency) {
      signal?.throwIfAborted();
      const checks = await Promise.allSettled(missing.slice(i, i + concurrency).map(async ({ id }) => {
        const detail = payload(await sdk.getExhibitById(id, { isLoadContract:1 }));
        if (detail.contracts?.some(c => c.subjectId === id && c.licenseeIdentityType === 3
            && String(c.licenseeId) === String(userId) && c.status === 0)) signedIds.add(id);
      }));
      signal?.throwIfAborted();
      if (checks.some(check => check.status === 'rejected')) failed = true;
    }
    if (failed && !items.some(item => signedIds.has(item.id))) throw Error('无法确认展品签约状态，请重试。');
  }
  return items.filter(item => signedIds.has(item.id));
}

export async function catalog(sdk, { signed = false, parent, signal } = {}) {
  const rows = await pages(page => parent
    ? sdk.getCollectionSubListByPage(parent.id, { ...page, sortType:1, isShowDetailInfo:1 })
    : sdk.getExhibitListByPage({ ...page, onlineStatus:1, sort:'createDate:-1' }), signal);
  const unique = new Map();
  for (const row of rows) {
    const item = entry(row, parent);
    if (item) unique.set(item.itemId || item.id, item);
  }
  const candidates = [...unique.values()];
  const items = signed && !parent ? await signedItems(sdk, candidates, signal) : candidates;
  // These badges are advisory. Always recheck the selected item before reading it.
  for (let i = 0; i < items.length; i += pageSize) {
    signal?.throwIfAborted();
    const batch = items.slice(i, i + pageSize);
    const [states] = await Promise.all([
      statuses(sdk, batch).catch(() => []),
      fillPresentation(sdk, batch).catch(() => {}),
    ]);
    batch.forEach((item, j) => item.access = states[j] || 'unknown');
  }
  signal?.throwIfAborted();
  return items;
}

function point(p) {
  return Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
    && p[0] >= 0 && p[0] <= WIDTH && p[1] >= 0 && p[1] <= HEIGHT;
}
const player = n => Number.isInteger(n) && n >= 0 && n < 6;
function validLine(line) {
  return ['run','pass','pen','screen'].includes(line?.type)
    && Array.isArray(line.points) && line.points.length >= 2 && line.points.every(point)
    && (line.bend === undefined || Number.isFinite(line.bend) && Math.abs(line.bend) <= WIDTH * 2)
    && (line.player == null || player(line.player));
}
function validStep(step) {
  return typeof step?.name === 'string' && (step.note == null || typeof step.note === 'string')
    && Number.isFinite(step.duration) && step.duration > 0 && step.duration <= 60
    && Array.isArray(step.players) && step.players.length === 6 && step.players.every(point)
    && step.ball && (step.ball.owner == null ? point(step.ball.position) : player(step.ball.owner))
    && Array.isArray(step.lines) && step.lines.every(validLine);
}

// The SVG renderer interpolates coordinates, so check every point before rendering.
export async function decodePlay(data) {
  if (typeof data?.text === 'function') data = await data.text();
  if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) data = new TextDecoder().decode(data);
  if (typeof data === 'string') {
    try { data = JSON.parse(data.replace(/^\uFEFF/, '')); } catch { data = null; }
  }
  if (typeof data?.title !== 'string' || !Array.isArray(data.steps) || !data.steps.length
      || !data.steps.every(validStep)) {
    throw Error('该 JSON 不符合 3 对 3 战术格式，无法播放。');
  }
  return data;
}

export async function loadOnline(sdk, item, signal) {
  const [state] = await statuses(sdk, [item]);
  signal.throwIfAborted();
  if (state !== 'ready') return { state };
  const config = { responseType:'text', timeout:20000 };
  const response = item.itemId
    ? await sdk.getCollectionSubFileStream(item.id, { itemId:item.itemId, config })
    : await sdk.getExhibitFileStream(item.id, { config });
  signal.throwIfAborted();
  const play = await decodePlay(response?.data ?? response);
  signal.throwIfAborted();
  return { state, play };
}
