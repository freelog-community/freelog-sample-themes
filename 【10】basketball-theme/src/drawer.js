import { icon, escapeText, introButton } from './view.js';
import { catalog } from './online.js';
import artwork from './playbook.svg?inline';

const badges = { ready:'可播放', locked:'需授权', unavailable:'暂不可用', unknown:'待核验' };
const safe = value => escapeText(String(value || ''));

function card(item, i) {
  const { title, author, cover, collection, access } = item;
  return `<div class="pb-entry"><button class="pb-card" data-pick="${i}">
    <span class="pb-cover">${icon(collection ? 'layers' : 'play', 23)}
      ${cover ? `<img alt="" loading="lazy" referrerpolicy="no-referrer" src="${safe(cover)}">` : ''}</span>
    <span class="pb-details">
      <strong>${safe(title)}</strong>
      <small>${collection ? '战术合集' : '单个战术'}${author ? ' · ' + safe(author) : ''}</small>
    </span>
    <span class="pb-badge" data-access="${access}">${access === 'locked' ? icon('lock',13) : ''}${badges[access]}</span>
  </button>${introButton(item, i)}</div>`;
}

function banner(item) {
  const tag = item ? 'button' : 'div';
  const caption = item?.collection ? '查看合集' : '查看战术';
  return `<${tag} class="pb-hero" ${item ? 'data-pick="0"' : ''}>
    <img alt="" src="${artwork}">
    ${item?.cover ? `<img class="pb-poster" alt="" referrerpolicy="no-referrer" src="${safe(item.cover)}">` : ''}
    <small>${item ? '本期精选' : 'PLAYBOOK'}</small>
    <strong>${safe(item?.title || '发现篮球战术')}</strong>
    ${item ? `<span>${caption} ${icon('play',12)}</span>` : ''}
  </${tag}>`;
}

export function createDrawer({ drawer, getSDK, on, signal, choose, recent, showIntro }) {
  const find = selector => drawer.querySelector(selector);
  const heading = find('h2');
  const search = find('input');
  const body = find('.pb-drawer-body');
  const feature = find('.pb-feature');
  const filters = find('.pb-filters');
  const list = find('.pb-catalog');
  const back = find('[data-back]');
  let signed, parent, items, filter, request, previous;
  function cancel() { request?.abort(); }
  function close() {
    cancel();
    drawer.close();
  }
  signal.addEventListener('abort', close, { once:true });
  on(drawer, 'cancel', cancel);
  on(drawer, 'click', e => {
    if (e.target === drawer && e.clientX < drawer.getBoundingClientRect().left) return close();
    const btn = e.target.closest('button');
    if (!btn) return;
    const data = btn.dataset;
    if ('intro' in data) return showIntro(data.intro === 'parent' ? parent : items[data.intro]);
    if ('dismiss' in data) close();
    if ('retry' in data) open(signed, parent);
    if ('back' in data) {
      cancel();
      ({ items, filter } = previous);
      parent = null;
      layout(previous.query);
      body.scrollTop = previous.scroll;
    }
    if (data.filter) {
      filter = data.filter;
      render();
      btn.focus();
    }
    if ('pick' in data) {
      const item = items[data.pick];
      if (item.collection) {
        previous = { items, filter, query:search.value, scroll:body.scrollTop };
        open(signed, item);
      } else {
        close();
        choose(item);
      }
    }
  });
  on(search, 'input', render);

  function render() {
    const text = search.value.trim().toLowerCase();
    const history = filter === 'recent' ? recent() : [];
    const visible = items.map((item, i) => ({ item, i })).filter(({ item }) => {
      if (filter === 'recent' && !history.includes(item.id)) return false;
      if (filter === 'single' && item.collection || filter === 'collection' && !item.collection) return false;
      return [item.title, item.author, item.intro, ...item.tags].join(' ').toLowerCase().includes(text);
    });
    if (filter === 'recent') visible.sort((a,b) => history.indexOf(a.item.id) - history.indexOf(b.item.id));
    feature.hidden = parent ? !feature.innerHTML : signed || !!text || filter !== 'all';
    filters.querySelectorAll('button').forEach(btn => btn.setAttribute('aria-pressed', btn.dataset.filter === filter));
    const empty = text ? '没有找到匹配的战术' : filter === 'recent' ? '最近还没有播放记录'
      : parent ? '合集中暂无 JSON 战术' : filter !== 'all' ? '此分类下暂无战术'
      : signed ? '还没有已签约的战术，可前往「发现」浏览。' : '当前节点暂无上架的 JSON 战术或合集。';
    list.innerHTML = visible.map(({item,i}) => card(item,i)).join('') || `<p role="status">${empty}</p>`;
  }

  function layout(query = '') {
    heading.textContent = parent?.title || (signed ? '线上战术库' : '发现');
    back.hidden = !parent;
    search.value = query;
    search.parentElement.hidden = !items;
    feature.innerHTML = parent ? introButton(parent, 'parent') : signed ? '' : banner(items?.[0]);
    feature.hidden = !feature.innerHTML;
    const options = [['all',signed ? '全部已签约' : '全部'],['single','单个战术'],['collection','战术合集']];
    if (signed) options.push(['recent','最近播放']);
    filters.innerHTML = !parent && items ? options.map(([key, label]) =>
      `<button data-filter="${key}">${label}</button>`).join('') : '';
    body.scrollTop = 0;
    if (items) render();
  }

  async function open(onlySigned, collection = null) {
    cancel();
    request = new AbortController();
    const { signal } = request;
    signed = onlySigned;
    parent = collection;
    items = null;
    filter = 'all';
    layout();
    list.innerHTML = '<p role="status">正在加载战术…</p>';
    if (!drawer.open) drawer.showModal();
    try {
      const sdk = getSDK();
      if (!sdk) {
        list.innerHTML = '<p>请从 Freelog 节点打开战术板，查看线上战术。</p>';
        return;
      }
      const result = await catalog(sdk, { signed, parent, signal });
      if (signal.aborted) return;
      items = result;
      layout();
    } catch {
      if (!signal.aborted) list.innerHTML = '<p role="alert">战术列表加载失败</p><button class="pb-dark" data-retry>重新加载</button>';
    }
  }
  return { open, close };
}
