import { basketball, courtLines } from './court.js';

const paths = {
  discover: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16.5 7.5l-3 6-6 3 3-6Z',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  back: 'M20 12H4m7-7-7 7 7 7',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  undo: 'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
  redo: 'm15 5 6 6-6 6m6-6H10a6 6 0 0 0-6 6v2',
  folder: 'M3 18V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v2M3 18l2-7h17l-2 8a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2Z',
  save: 'M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7 3v6h9V3M7 21v-8h10v8',
  plus: 'M12 5v14M5 12h14',
  move: 'M4 3l16.5 9L13 14l-3.5 7Z',
  run: 'M3 19C4 9 11 6 21 6m-6-4 6 4-5 6',
  pass: 'M3 20l2-2m3-3 2-2m3-3 2-2m3-3 2-2M12 3h8v8',
  screen: 'M4 20 17 7m-5-5 10 10',
  pen: 'M3 21l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16ZM14 6l4 4',
  erase: 'M20 20H8l-5-5a2 2 0 0 1 0-3l9-9a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3l-8 8M7 8l10 9',
  trash: 'M3 6h18M9 6V3h6v3m-10 0 1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  shrink: 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  previous: 'M5 5v14M19 5 9 12l10 7Z',
  next: 'M19 5v14M5 5l10 7-10 7Z',
  play: 'M6 4.4Q6 3 7.5 3.8L21 12 7.5 20.2Q6 21 6 19.6Z',
  pause: 'M6 5h3v14H6ZM15 5h3v14h-3Z',
  down: 'm6 9 6 6 6-6',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  note: 'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v11l-5 5H6a2 2 0 0 1-2-2ZM15 21v-5h5M8 8h8M8 12h5',
  close: 'M6 6l12 12M6 18 18 6',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  layers: 'M12 3 2 8l10 5 10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
};

export function icon(name, size = 19) {
  const solid = ['previous','next','play','pause','move'].includes(name);
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${solid ? 'currentColor' : 'none'}"
    stroke="currentColor" stroke-width="${name === 'more' ? 3.6 : 1.9}" stroke-linejoin="round" stroke-linecap="round"
    aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}

export const escapeText = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function introButton(item, index) {
  const source = item.intro ? item : index == null ? item.parent : null;
  if (!source?.intro) return '';
  const label = source.collection ? '合集简介' : '战术简介';
  const action = index == null ? 'data-act="intro"' : `data-intro="${index}"`;
  return `<button type="button" class="pb-intro" ${action} aria-haspopup="dialog"
    aria-label="查看${escapeText(source.title)}的完整${label}">
    <span><b>${label}</b>${escapeText(source.intro)}</span>${icon('back',15)}
  </button>`;
}

export function introContent(item) {
  return [item, item.parent].filter(source => source?.intro).map(source =>
    `<section class="pb-intro-full">
      ${source.cover ? `<img alt="" referrerpolicy="no-referrer" src="${escapeText(source.cover)}">` : ''}
      <strong>${source.collection ? '合集 · ' : ''}${escapeText(source.title)}</strong>
      <p>${escapeText(source.intro)}</p>
    </section>`).join('');
}

const tools = [
  ['move', '移动', '拖动球员或篮球，双击球员切换持球人'],
  ['run', '跑位', '从球员身上拖出跑位线，拖动橙色圆点调整弧度，回放时沿线跑动'],
  ['pass', '传球', '拖动画出传球虚线，再拖动橙色圆点调整弧度'],
  ['screen', '掩护', '拖动画出掩护线'],
  ['pen', '画笔', '自由标注'],
  ['erase', '橡皮', '点击标线以擦除'],
];

export const view = `
<header class="pb-top">
  <div class="pb-wrap">
    <div class="pb-logo">
      <svg width="38" height="38" viewBox="-21 -21 42 42" aria-hidden="true">
        <circle r="20" fill="#ff621d"/>
        <g fill="none" stroke="white" stroke-width="2.3" transform="rotate(34)">
          <path d="M0 -20V20M-20 0H20M-14 -15C-4 -10 -4 10 -14 15M14 -15C4 -10 4 10 14 15"/>
        </g>
      </svg>Playbook
    </div>
    <span class="pb-sub">篮球战术板</span>
    <button data-act="help" title="使用说明" aria-label="使用说明">${icon('help',20)}</button>
    <nav class="pb-nav" aria-label="战术导航">
      <button data-act="discover" aria-haspopup="dialog">${icon('discover')}发现</button>
      <button data-act="signed" aria-haspopup="dialog">${icon('layers')}线上战术库</button>
      <button data-act="library" aria-haspopup="dialog">${icon('folder')}本地战术库</button>
      <div class="pb-feedback">
        <button aria-label="反馈与建议" aria-expanded="false" aria-controls="pb-feedback-panel">💬<span>反馈与建议</span></button>
        <section id="pb-feedback-panel" hidden>
          <h2>反馈与建议</h2>
          <p>有更好的玩法？遇到了问题？<br>欢迎添加战术板作者微信，一起打磨战术板。</p>
          <div>微信号 <strong>lxx1258012520</strong><button aria-label="复制微信号">复制</button></div>
          <div>邮箱 <a href="mailto:794863296@qq.com">794863296@qq.com</a><button aria-label="复制邮箱">复制</button></div>
        </section>
      </div>
    </nav>
    <div class="pb-spacer"></div>
    <i class="pb-divider"></i>
    <button data-act="new">${icon('plus')}新建</button>
    <button data-act="return" class="pb-dark">${icon('back',16)}返回编辑</button>
    <button data-act="save" class="pb-dark">${icon('save',17)}保存<span>战术</span></button>
    <div class="pb-account" aria-label="Freelog 账号" role="group" hidden>
      <div class="pb-guest">
        <button type="button" data-act="login">登录</button>
        <button type="button" data-act="register">注册</button>
      </div>
      <div class="pb-member" hidden>
        <span class="pb-avatar" aria-hidden="true"><span></span><img alt="" hidden></span>
        <span class="pb-username"></span>
        <button type="button" data-act="logout" aria-label="退出登录">退出<span>登录</span></button>
      </div>
    </div>
  </div>
</header>
<main class="pb-wrap pb-work">
  <section class="pb-board" aria-label="半场战术板">
    <div class="pb-tools">
      <div class="pb-view-info"><b>线上战术</b><strong></strong><small></small></div>
      ${tools.map(([id, name, tip]) => `<button data-tool="${id}" title="${tip}" aria-label="${name}">${icon(id)}<span>${name}</span></button>`).join('')}
      <div class="pb-spacer"></div>
      <button data-act="undo" title="撤销 (Ctrl+Z)" aria-label="撤销">${icon('undo')}</button>
      <button data-act="redo" title="重做 (Ctrl+Shift+Z)" aria-label="重做">${icon('redo')}</button>
      <button data-act="clear" title="清空本步标线" aria-label="清空本步标线">${icon('trash')}</button>
      <i class="pb-divider"></i>
      <button data-act="expand" title="放大战术板" aria-label="放大战术板">${icon('expand')}</button>
    </div>
    <div class="pb-court">
      <canvas aria-hidden="true"></canvas>
      <svg viewBox="0 0 1000 680" class="pb-field" aria-label="3 对 3 篮球半场">
        ${courtLines}
        <g class="pb-drawings"></g>
        <g class="pb-pieces"></g>
        <g class="pb-curve-handle" visibility="hidden">
          <title>拖动调整弧度，拉回中点恢复直线</title>
          <circle r="23" fill="transparent"/>
          <circle r="11" fill="#fa5c16" stroke="white" stroke-width="3.5"/>
        </g>
      </svg>
      <div class="pb-gate" role="status" hidden></div>
    </div>
    <div class="pb-player">
      <button data-act="previous" title="上一步" aria-label="上一步">${icon('previous',20)}</button>
      <button data-act="play" aria-label="播放">${icon('play',21)}</button>
      <button data-act="next" title="下一步" aria-label="下一步">${icon('next',20)}</button>
      <div class="pb-track"><div class="pb-ticks"></div>
        <input aria-label="回放进度" type="range" min="0" step="0.01" value="0">
      </div>
      <div class="pb-time"><b>00:00</b> / <span></span></div>
      <label class="pb-speed"><span>1×</span>${icon('down',15)}
        <select aria-label="回放速度">${[0.5,1,1.5,2].map(n => `<option value="${n}" ${n===1?'selected':''}>${n}×</option>`).join('')}</select>
      </label>
    </div>
  </section>
  <aside class="pb-panel">
    <div class="pb-summary">
      <div class="pb-title"><button data-act="rename"><strong></strong>${icon('pen',16)}</button><span>3V3 · 半场</span></div>
      <div class="pb-watch-intro"></div>
      <div class="pb-legend">
        <span><i></i>进攻方</span><span><i></i>防守方</span>
        <span><svg width="17" height="17" viewBox="-20 -20 40 40">${basketball}</svg>篮球</span>
      </div>
    </div>
    <div class="pb-steps-head">
      <h2>战术步骤</h2><span></span><div class="pb-spacer"></div>
      <button data-act="add" title="在当前步骤之后插入新站位">${icon('plus',16)}添加步骤</button>
    </div>
    <div class="pb-steps"></div>
    <div class="pb-notes">
      <h2>${icon('note',17)}步骤备注</h2>
      <textarea rows="3" aria-label="步骤备注" maxlength="500" placeholder="记录这一步的战术要点…"></textarea>
    </div>
  </aside>
</main>
<dialog aria-labelledby="pb-dialog-title"></dialog>
<dialog class="pb-drawer" aria-labelledby="pb-drawer-title">
  <header>
    <button data-back aria-label="返回列表" hidden>${icon('back')}</button>
    <h2 id="pb-drawer-title"></h2>
    <button data-dismiss aria-label="关闭">${icon('close')}</button>
  </header>
  <div class="pb-drawer-body">
    <div class="pb-feature"></div>
    <label class="pb-search">${icon('search',18)}<input type="search" placeholder="搜索战术、作者或标签" aria-label="搜索战术、作者或标签"></label>
    <div class="pb-filters"></div>
    <div class="pb-catalog"></div>
  </div>
</dialog>
<div class="pb-toast" role="status" hidden></div>`
