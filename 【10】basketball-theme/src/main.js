import './styles.css';
import { view, icon, escapeText } from './view.js';
import { paintFloor, pieces, marking, thumbnail } from './court.js';
import { isRoute, routeGeometry, fitBend, dragBend } from './routes.js';
import { dragPlayer, spacePlayers, PLAYER_RADIUS } from './motion.js';
import { WIDTH, HEIGHT, ballPosition, clamp, createPlay, frameAt, nextPhase, placeBall, startTime } from './model.js';

let dispose;
function mount() {
  dispose?.();
  const root = document.getElementById('basketball-root');
  root.innerHTML = view;
  const $ = selector => root.querySelector(selector);
  const action = name => $(`[data-act="${name}"]`);
  const field = $('.pb-field');
  const handle = $('.pb-curve-handle');
  const notes = $('textarea');
  const slider = $('.pb-track input');
  const ticks = $('.pb-ticks');
  const dialog = $('dialog');
  const events = new AbortController();
  const on = (el, type, handler) => el.addEventListener(type, handler, { signal: events.signal });
  paintFloor($('canvas'));
  const resize = new ResizeObserver(([{ contentRect: { width, height } }]) => {
    if (!height || !width) return;
    const ratio = width * HEIGHT / (height * WIDTH);
    field.style.setProperty('--round', ratio);
    // Fit the round marker inside its logical collision disc on stretched courts.
    field.style.setProperty('--player-scale', `${Math.min(1, 1 / ratio)} ${Math.min(1, ratio)}`);
  });
  resize.observe(field);

  let toastTimer;
  function toast(message) {
    const node = $('.pb-toast');
    node.textContent = message;
    node.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.hidden = true, 2400);
  }

  const prefix = 'freelog.basketball.v1.';
  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(prefix + key)) ?? fallback;
    } catch { return fallback; }
  }
  function write(key, data) {
    try {
      localStorage.setItem(prefix + key, JSON.stringify(data));
      return true;
    } catch {
      toast('浏览器存储不可用或空间不足，本次修改仅在当前页面保留');
      return false;
    }
  }

  function normalizePlay(item) {
    for (const step of item.steps) step.players = spacePlayers(step.players);
    return item;
  }
  let play = normalizePlay(read('draft', createPlay(true)));
  let index = 0;
  let time = 0;
  let tool = 'move';
  let selectedRoute = null;
  let showedCurveTip = false;
  let drag;
  let lastTap;
  let animation;
  let lastTick;
  const undo = [], redo = [];
  const current = () => play.steps[index];
  const total = () => startTime(play.steps, play.steps.length);
  const snapshot = () => ({ play: structuredClone(play), index });

  function commit(before) {
    undo.push(before);
    if (undo.length > 60) undo.shift();
    redo.length = 0;
    refresh();
  }
  function edit(change) {
    snapToStep();
    const before = snapshot();
    change();
    commit(before);
  }
  function restore(from, to) {
    if (!from.length) return;
    pause();
    to.push(snapshot());
    ({ play, index } = from.pop());
    refresh();
  }

  function selectRoute(i = null) {
    selectedRoute = i;
    handle.setAttribute('visibility', i == null ? 'hidden' : 'visible');
    if (i == null) return;
    const { points, bend } = current().lines[i];
    let [x, y] = routeGeometry(points, bend).middle;
    if (points.length > 2) {
      const path = field.querySelector(`[data-line="${i}"] path`);
      ({ x, y } = path.getPointAtLength(path.getTotalLength() / 2));
    }
    handle.setAttribute('transform', `translate(${x} ${y})`);
  }
  function draw(step, opacity = 1) {
    $('.pb-pieces').innerHTML = pieces(step);
    const drawings = $('.pb-drawings');
    drawings.style.opacity = opacity;
    drawings.innerHTML = step.lines.map(marking).join('');
    if (selectedRoute != null) selectRoute(selectedRoute);
  }
  function chooseTool(name) {
    selectRoute();
    tool = name;
    field.dataset.mode = name;
    root.querySelectorAll('[data-tool]').forEach(btn => btn.setAttribute('aria-pressed', btn.dataset.tool === name));
  }
  function updateSelection() {
    const rows = root.querySelectorAll('.pb-row');
    rows.forEach((row, i) => {
      row.classList.toggle('active', i === index);
      row.querySelector('[data-step]').setAttribute('aria-current', i === index ? 'step' : 'false');
    });
    const container = $('.pb-steps');
    const rect = rows[index].getBoundingClientRect();
    const bounds = container.getBoundingClientRect();
    if (rect.bottom > bounds.bottom) container.scrollTop += rect.bottom - bounds.bottom + 2;
    if (rect.top < bounds.top) container.scrollTop -= bounds.top - rect.top + 2;
    if (rect.right > bounds.right) container.scrollLeft += rect.right - bounds.right + 10;
    if (rect.left < bounds.left) container.scrollLeft -= bounds.left - rect.left + 10;
    notes.value = current().note;
    action('previous').disabled = index === 0;
    action('next').disabled = index === play.steps.length - 1;
    action('clear').disabled = !current().lines.length;
  }

  function refresh() {
    $('.pb-title strong').textContent = play.title;
    $('.pb-steps-head span').textContent = play.steps.length;
    $('.pb-steps').innerHTML = play.steps.map((step, i) => `
      <div class="pb-row">
        <button data-step="${i}">${thumbnail(step)}
          <span><strong>${i + 1}. ${escapeText(step.name)}</strong>
          <small>${icon('clock',13)}${step.duration.toFixed(1)} 秒</small></span>
        </button>
        <button data-edit="${i}" title="编辑步骤和时长" aria-label="编辑第 ${i + 1} 步">${icon('more')}</button>
      </div>`).join('');
    action('undo').disabled = !undo.length;
    action('redo').disabled = !redo.length;
    slider.max = total();
    $('.pb-time span').textContent = clock(total());
    ticks.innerHTML = play.steps.map((_, i) => `<i style="left:${startTime(play.steps,i) / total() * 100}%"></i>`).join('');
    select(index);
    write('draft', play);
  }

  function clock(t) {
    return [Math.floor(t / 60), Math.floor(t % 60)].map(n => String(n).padStart(2, '0')).join(':');
  }
  function seek(t) {
    selectRoute();
    time = clamp(t, 0, total());
    const frame = frameAt(play.steps, time);
    if (index !== frame.index) {
      index = frame.index;
      updateSelection();
    }
    draw(frame.step, frame.opacity);
    $('.pb-time b').textContent = clock(time);
    slider.value = time;
    ticks.style.setProperty('--progress', time / total() * 100 + '%');
    Array.from(ticks.children).forEach((tick, i) => tick.classList.toggle('played', i <= index));
  }
  function pause() {
    if (animation == null) return;
    cancelAnimationFrame(animation);
    animation = null;
    action('play').innerHTML = icon('play', 21);
    action('play').setAttribute('aria-label', '播放');
  }
  function select(i) {
    pause();
    index = clamp(i, 0, play.steps.length - 1);
    updateSelection();
    seek(startTime(play.steps, index));
  }
  function snapToStep() {
    pause();
    if (time !== startTime(play.steps, index)) select(index);
  }
  function tick(now) {
    seek(time + Math.max(0, now - lastTick) / 1000 * Number($('.pb-speed select').value));
    lastTick = now;
    if (time >= total()) pause();
    else animation = requestAnimationFrame(tick);
  }
  function togglePlayback() {
    if (animation != null) return pause();
    if (play.steps.length === 1) {
      toast('添加步骤并调整站位后，即可回放移动过程');
      return;
    }
    selectRoute();
    if (time >= total() || (index === play.steps.length - 1 && time === startTime(play.steps, index))) seek(0);
    action('play').innerHTML = icon('pause', 21);
    action('play').setAttribute('aria-label', '暂停');
    lastTick = performance.now();
    animation = requestAnimationFrame(tick);
  }
  on(slider, 'input', () => { pause(); seek(Number(slider.value)); });
  on($('.pb-speed select'), 'change', e => $('.pb-speed span').textContent = e.target.value + '×');
  on(notes, 'focus', pause);
  on(notes, 'input', () => {
    current().note = notes.value;
    write('draft', play);
  });

  function point(e, margin = 3) {
    const rect = field.getBoundingClientRect();
    return [
      clamp(Math.round((e.clientX - rect.left) / rect.width * WIDTH), margin, WIDTH - margin),
      clamp(Math.round((e.clientY - rect.top) / rect.height * HEIGHT), margin, HEIGHT - margin),
    ];
  }
  // Touch browsers sometimes dispatch events to the outer SVG. Match the closest
  // piece in screen pixels so small markers still have a usable hit area.
  function hitPiece(e) {
    const rect = field.getBoundingClientRect();
    const [x, y] = point(e);
    const step = current();
    const distance = ([a, b]) => Math.hypot((x - a) * rect.width / WIDTH, (y - b) * rect.height / HEIGHT);
    const toBall = distance(ballPosition(step));
    if (toBall <= 20 * rect.width / WIDTH) return { player:null };
    const padding = e.pointerType === 'touch' ? 18 : 0;
    let closest = Math.max(padding, PLAYER_RADIUS * Math.min(rect.width / WIDTH, rect.height / HEIGHT));
    let hit;
    step.players.forEach((pos, player) => {
      const d = distance(pos);
      if (d <= closest) {
        hit = { player };
        closest = d;
      }
    });
    return toBall < closest && toBall <= padding ? { player:null } : hit;
  }
  on(field, 'pointerdown', e => {
    if (drag || e.button !== 0 || !e.isPrimary) return;
    const target = e.target === field ? field.ownerDocument.elementFromPoint(e.clientX, e.clientY) : e.target;
    const line = target?.closest('[data-line]');
    if (animation != null || (time !== total() && time !== startTime(play.steps, index))) {
      snapToStep();
      return;
    }
    if (time === total()) snapToStep();
    if (tool === 'erase') {
      if (line) edit(() => current().lines.splice(Number(line.dataset.line), 1));
      return;
    }
    const onHandle = selectedRoute != null && handle.contains(target);
    const route = line?.hasAttribute('data-route') ? Number(line.dataset.line) : null;
    const hit = tool === 'move' && !onHandle ? hitPiece(e) : null;
    const bending = onHandle || (tool === 'move' && !hit && route != null);
    if (!onHandle) selectRoute(bending ? route : null);
    if (tool === 'move' && !hit && !bending) return;
    field.setPointerCapture(e.pointerId);
    drag = { id:e.pointerId, before:snapshot(), start:point(e), player:hit?.player, bending, route };
    if (!bending && tool !== 'move') {
      if (isRoute(tool)) drag.samples = [drag.start];
      current().lines.push({ type:tool, points:[drag.start] });
    }
  });
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const step = current();
    const [x,y] = point(e);
    const dx = x - drag.start[0], dy = y - drag.start[1];
    if (!drag.moved && Math.hypot(dx,dy) < 4) return;
    drag.moved = true;
    if (drag.bending) {
      const original = drag.before.play.steps[index].lines[selectedRoute];
      const line = step.lines[selectedRoute];
      line.points = [original.points[0], original.points.at(-1)];
      line.bend = dragBend(original, dx, dy);
    } else if (tool === 'move') {
      if (drag.player != null) {
        const [a,b] = drag.before.play.steps[index].players[drag.player];
        step.players[drag.player] = dragPlayer(step.players, drag.player, [a + dx, b + dy]);
      } else step.ball = { position:point(e,20) };
    } else if (drag.samples) {
      const line = step.lines.at(-1);
      const [a,b] = drag.samples.at(-1);
      line.points[1] = [x,y];
      line.bend = fitBend([...drag.samples, line.points[1]]);
      if (Math.hypot(x - a, y - b) >= 5) drag.samples.push(line.points[1]);
    } else {
      const points = step.lines.at(-1).points;
      const [a,b] = points.at(-1);
      if (tool === 'screen') points[1] = [x,y];
      else if (Math.hypot(x - a,y - b) >= 6) points.push([x,y]);
    }
    draw(step);
  }
  function cancelDrag() {
    if (!drag) return;
    play = drag.before.play;
    drag = null;
    draw(current());
  }
  on(field, 'pointermove', move);
  on(field, 'pointercancel', cancelDrag);
  on(field, 'lostpointercapture', cancelDrag);
  on(field, 'pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    move(e);
    const { before, samples, bending } = drag;
    if (bending) {
      const original = before.play.steps[index].lines[selectedRoute];
      const unchanged = original.points.length === 2 &&
        current().lines[selectedRoute].bend === (original.bend ?? 0);
      if (!drag.moved || unchanged) return cancelDrag();
    }
    if (drag.samples && (!drag.moved || routeGeometry(current().lines.at(-1).points).length < 12)) {
      const { route } = drag;
      cancelDrag();
      selectRoute(route);
      return;
    }
    if (!drag.moved && tool === 'move') {
      const player = drag.player;
      drag = null;
      if (player != null && lastTap?.player === player && e.timeStamp - lastTap.time < 400) {
        edit(() => current().ball = { owner: player });
        lastTap = null;
      } else lastTap = { player, time:e.timeStamp };
      return;
    }
    lastTap = null;
    if (!drag.moved || (!drag.bending && tool !== 'move' && current().lines.at(-1).points.length < 2)) return cancelDrag();
    if (!drag.bending && tool === 'move' && drag.player == null) current().ball = placeBall(current().players, point(e,20));
    const route = samples ? current().lines.length - 1 : selectedRoute;
    drag = null;
    commit(before);
    if (route != null) selectRoute(route);
    if (samples && !showedCurveTip) {
      toast('拖动橙色圆点调整弧度，点击路线可再次编辑');
      showedCurveTip = true;
    }
  });

  function modal(title, content, submit, extra) {
    pause();
    dialog.innerHTML = `<form><header><h2 id="pb-dialog-title">${title}</h2>
      <button type="button" data-close aria-label="关闭">${icon('close')}</button></header>${content}</form>`;
    dialog.querySelector('form').onsubmit = e => {
      e.preventDefault();
      if (submit?.(new FormData(e.target)) !== false) dialog.close();
    };
    dialog.onclick = e => {
      const btn = e.target.closest('button');
      if (btn?.hasAttribute('data-close')) dialog.close();
      else if (btn?.type === 'button') extra?.(btn.dataset);
    };
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('input')?.select();
  }
  const nameField = (label, name) => `<label>${label}<input name="title" required maxlength="36" pattern=".*\\S.*" value="${escapeText(name)}"></label>`;
  const confirm = label => `<button class="pb-dark" type="submit">${label}</button>`;
  function editStep(i) {
    select(i);
    const step = current();
    modal('编辑步骤', `
      ${nameField('步骤名称', step.name)}
      <label>时长（秒）<input name="duration" type="number" min="0.5" max="60" step="0.5" required value="${step.duration}"></label>
      <button type="button" data-shift="-1" ${i ? '' : 'disabled'}>上移</button>
      <button type="button" data-shift="1" ${i === play.steps.length - 1 ? 'disabled' : ''}>下移</button>
      <button type="button" data-copy>复制步骤</button>
      <div class="pb-actions">
        <button type="button" data-danger ${play.steps.length === 1 ? 'disabled' : ''}>删除步骤</button>
        <div class="pb-spacer"></div>${confirm('完成')}
      </div>`, data => edit(() => {
        step.name = data.get('title').trim();
        step.duration = Number(data.get('duration'));
      }), option => {
        dialog.close();
        edit(() => {
          if ('danger' in option) {
            play.steps.splice(i,1);
            index = Math.min(i, play.steps.length - 1);
          } else if ('copy' in option) {
            play.steps.splice(++index,0,structuredClone(step));
          } else {
            index += Number(option.shift);
            play.steps.splice(i,1);
            play.steps.splice(index,0,step);
          }
        });
      });
  }

  const saved = () => read('plays', []);
  function save() {
    modal('保存到战术库', `${nameField('战术名称',play.title)}
      <p>保存在当前浏览器。使用已有名称将更新同名战术。</p>
      <div class="pb-actions">${confirm('保存')}</div>`, data => {
      const title = data.get('title').trim();
      const list = saved().filter(item => item.title !== title);
      if (!write('plays', [{ ...play, title }, ...list])) return;
      play.title = title;
      $('.pb-title strong').textContent = title;
      write('draft', play);
      toast('已保存到战术库');
    });
  }
  function loadPlay(item) {
    edit(() => { play = normalizePlay(item); index = 0; });
    chooseTool('move');
    dialog.close();
  }
  function library() {
    const list = saved();
    modal('战术库', `
      <p>本机保存的战术</p>
      ${list.map((item,i) => `<div class="pb-library"><strong>${escapeText(item.title)}</strong>
        <button type="button" data-open="${i}">打开</button>
        <button type="button" data-remove="${i}" aria-label="删除战术">${icon('trash',16)}</button></div>`).join('') || '<p>暂无保存的战术</p>'}
      <div class="pb-library"><strong>高位挡拆 · 示例</strong><button type="button" data-example>打开</button></div>
      <p>打开后将替换当前草稿，可通过撤销恢复。</p>`, null, option => {
      if ('remove' in option) {
        const i = Number(option.remove);
        modal('删除战术', `<p>确定删除「${escapeText(list[i].title)}」？</p>
          <div class="pb-actions"><button type="button" data-close>取消</button>${confirm('删除')}</div>`, () => {
          list.splice(i,1);
          write('plays',list);
          library();
          return false;
        });
      } else loadPlay('example' in option ? createPlay(true) : list[option.open]);
    });
  }
  function expand() {
    const expanded = root.classList.toggle('pb-expanded');
    const btn = action('expand');
    btn.innerHTML = icon(expanded ? 'shrink' : 'expand');
    btn.title = expanded ? '退出放大' : '放大战术板';
    btn.setAttribute('aria-label',btn.title);
  }
  const actions = {
    undo: () => restore(undo, redo), redo: () => restore(redo, undo),
    play: togglePlayback, previous: () => select(index - 1), next: () => select(index + 1),
    clear: () => edit(() => current().lines = []),
    add: () => edit(() => {
      const step = nextPhase(current(), index + 2);
      play.steps.splice(++index, 0, step);
      chooseTool('move');
    }),
    rename: () => modal('重命名战术', nameField('战术名称',play.title) +
      `<div class="pb-actions">${confirm('完成')}</div>`,
      data => edit(() => play.title = data.get('title').trim())),
    new: () => modal('新建战术', nameField('战术名称','未命名战术') +
      `<p>将从基础站位开始。当前草稿会被替换，可通过撤销恢复。</p><div class="pb-actions">${confirm('新建')}</div>`,
      data => loadPlay({ ...createPlay(), title:data.get('title').trim() })),
    help: () => modal('使用说明', `
      <p><b>布置站位</b>　拖动球员遇到阻挡时，可从侧面绕过。将篮球拖至球员附近，或双击球员切换持球人。</p>
      <p><b>标注路线</b>　从起点拖到终点，跑位实线和传球虚线会自动平滑。拖动橙色圆点调节弧度，拉回两端之间可恢复直线。点击路线可再次编辑，点击空白处收起圆点。橡皮可点选擦除一条线。</p>
      <p><b>编排动作</b>　点击「添加步骤」继承当前站位，再拖出下一步的站位和球权。标线仅作讲解，实际动作由相邻站位决定。点步骤右侧的 ··· 修改时长、顺序和名称。</p>
      <p><b>回放</b>　选中第一步后按播放或空格键。球员会自动避让，防守方默认晚 0.2 秒启动，短步骤会缩短延迟。可拖动进度条或切换倍速。</p>
      <p><b>保存</b>　自动保留本机草稿。点击「保存战术」可将多套战术存入当前浏览器。</p>`),
    save, library, expand,
  };
  on(root, 'click', e => {
    const btn = e.target.closest('button');
    if (!btn || drag || dialog.contains(btn)) return;
    const data = btn.dataset;
    if (data.tool) { snapToStep(); chooseTool(data.tool); }
    if (data.act) actions[data.act]();
    if ('step' in data) select(Number(data.step));
    if ('edit' in data) editStep(Number(data.edit));
  });
  on(window, 'keydown', e => {
    if (dialog.open || e.target.closest?.('input,textarea,select,[contenteditable]')) return;
    if (e.key === 'Escape') {
      if (drag) cancelDrag();
      else if (selectedRoute != null) selectRoute();
      else if (root.classList.contains('pb-expanded')) expand();
      else chooseTool('move');
    }
    if (drag) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      (e.shiftKey ? actions.redo : actions.undo)();
    } else if (e.code === 'Space' && !e.repeat && !e.target.closest?.('button')) {
      e.preventDefault();
      togglePlayback();
    }
  });
  chooseTool('move');
  refresh();
  dispose = () => {
    pause();
    events.abort();
    resize.disconnect();
    clearTimeout(toastTimer);
    dialog.close();
    root.classList.remove('pb-expanded');
    root.replaceChildren();
    dispose = undefined;
  };
}

window.mount = mount;
window.unmount = () => dispose?.();
if (!window.__MICRO_APP_ENVIRONMENT__) mount();
