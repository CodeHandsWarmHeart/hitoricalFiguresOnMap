/**
 * 人物专属子时间轴模块
 * 选中人物后显示，只覆盖人物生卒年范围
 *
 * 交互：
 *   - 🔵 深蓝圆点（事件） → 点击画轨迹 + 显示事件窗口
 *   - ○ 浅蓝圆点（纯轨迹） → 点击画轨迹 + 只显示气泡
 *   - ▼ 向下箭头 handle（静态位置指示器，随当前节点移动）
 *   - ▶ 播放按钮 → 自动依次点击各节点（event 10s / track 5s）
 */

window.CharTimeline = (function() {

  let character = null;
  let handleYear = 0;
  let listeners = { nodeClick: [], yearChange: [] };

  // ===== 自动播放 =====
  let playing = false;
  let playTimer = null;
  let playRemaining = 0;        // 当前节点剩余秒数
  let playCurrentIdx = -1;      // 当前播放到的节点索引
  const EVENT_HOLD = 10;        // 事件节点停留 10s
  const TRACK_HOLD = 5;         // 轨迹节点停留 5s

  function isEventNode(node) { return node.nodeType === 'event'; }
  function holdSeconds(node) { return isEventNode(node) ? EVENT_HOLD : TRACK_HOLD; }

  function startPlay() {
    if (!character || !character.nodes || character.nodes.length === 0) return;
    if (playing) return;
    playing = true;

    // 如果从未播放过，或已到末尾 → 从头开始
    if (playCurrentIdx < 0 || playCurrentIdx >= character.nodes.length) {
      playCurrentIdx = 0;
    }
    onNodeClick(playCurrentIdx);                    // 立即跳到当前节点
    playRemaining = holdSeconds(character.nodes[playCurrentIdx]);
    setPlayButtonUI(true);
    tick();
  }

  function stopPlay() {
    playing = false;
    if (playTimer) { clearInterval(playTimer); playTimer = null; }
    setPlayButtonUI(false);
    updatePlayLabel();
  }

  function tick() {
    if (!playing) return;
    updatePlayLabel();
    playTimer = setInterval(() => {
      if (!playing) return;
      playRemaining -= 1;
      updatePlayLabel();
      if (playRemaining <= 0) {
        // 跳到下一节点
        if (playCurrentIdx + 1 < character.nodes.length) {
          playCurrentIdx += 1;
          onNodeClick(playCurrentIdx);
          playRemaining = holdSeconds(character.nodes[playCurrentIdx]);
        } else {
          stopPlay();  // 播完
        }
      }
    }, 1000);
  }

  function togglePlay() {
    if (playing) {
      // 正在播放 → 停止在当前节点
      stopPlay();
    } else {
      startPlay();
    }
  }

  function updatePlayLabel() {
    const btn = document.getElementById('char-play-btn');
    if (!btn) return;
    const nodes = character ? character.nodes : [];
    const node = nodes[playCurrentIdx];
    if (playing && node) {
      const t = isEventNode(node) ? '事件' : '轨迹';
      btn.title = `播放中 · ${t}${playCurrentIdx+1}/${nodes.length} · 剩 ${playRemaining}s`;
      btn.querySelector('.char-play-label').textContent = `⏸ ${playRemaining}s`;
    } else {
      btn.title = '自动播放（依序点击各节点）';
      btn.querySelector('.char-play-label').textContent = '▶ 播放';
    }
  }

  function setPlayButtonUI(isPlaying) {
    const btn = document.getElementById('char-play-btn');
    if (!btn) return;
    btn.classList.toggle('playing', isPlaying);
    updatePlayLabel();
  }

  // ===== 导出 =====

  function on(event, cb) {
    if (listeners[event]) listeners[event].push(cb);
  }

  function emit(event, data) {
    if (listeners[event]) listeners[event].forEach(cb => cb(data));
  }

  function init(cha) {
    character = cha;
    if (!cha) { hide(); return; }

    // 停止正在进行的播放
    stopPlay();
    playCurrentIdx = -1;

    handleYear = cha.birth;
    show();
    renderBar();
    renderHandle();
    renderPlayButton();
    updateHeader();
    updateEmptyState();

    // 自动点选第一个节点（同时开启播放）
    const firstIdx = findFirstInteractiveNode();
    if (firstIdx >= 0) {
      // 用 setTimeout 确保在 main.js 的 hide() 之后执行
      setTimeout(() => {
        playCurrentIdx = firstIdx - 1;
        startPlay();
      }, 50);
    }
  }

  function updateEmptyState() {
    const bar = document.getElementById('char-timeline-bar');
    if (!bar) return;
    const container = document.getElementById('char-timeline-container');
    let empty = document.querySelector('.char-empty-nodes');
    const count = character?.nodes?.length || 0;
    container?.classList.toggle('is-empty', count === 0);
    if (!count) {
      if (!empty) {
        empty = document.createElement('div');
        empty.className = 'char-empty-nodes';
        empty.textContent = '暂无可靠的地点或事件节点；生平简介与来源见右侧详情。';
        bar.appendChild(empty);
      }
      empty.style.display = 'block';
    } else if (empty) {
      empty.style.display = 'none';
    }
    ['char-play-prev', 'char-play-btn', 'char-play-next'].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.disabled = count === 0;
        btn.classList.toggle('is-disabled', count === 0);
      }
    });
  }

  function show() {
    document.getElementById('char-timeline-container').style.display = 'block';
  }

  function hide() {
    document.getElementById('char-timeline-container').style.display = 'none';
    stopPlay();
    character = null;
    document.getElementById('char-timeline-container')?.classList.remove('is-empty');
  }

  function updateHeader() {
    if (!character) return;
    document.getElementById('char-timeline-name').textContent = character.name;
    document.getElementById('char-timeline-lifespan').textContent =
      `${MainTimeline.formatYear(character.birth)} — ${MainTimeline.formatYear(character.death)}`;
  }

  function pctToYear(pct) {
    if (!character) return 0;
    const clamped = Math.max(0, Math.min(1, pct));
    return Math.round(character.birth + (character.death - character.birth) * clamped);
  }

  function yearToPct(y) {
    if (!character) return 0;
    const total = character.death - character.birth;
    return total > 0 ? (y - character.birth) / total : 0;
  }

  function findFirstInteractiveNode() {
    if (!character || !character.nodes) return -1;
    for (let i = 0; i < character.nodes.length; i++) {
      const n = character.nodes[i];
      if (n.nodeType === 'event') return i;
    }
    for (let i = 0; i < character.nodes.length; i++) {
      const n = character.nodes[i];
      if (n.province && n.city) return i;
    }
    return character.nodes.length > 0 ? 0 : -1;
  }

  /**
   * 渲染静态 handle（不可拖拽，仅指示当前选中节点位置）
   */
  function renderHandle() {
    const bar = document.getElementById('char-timeline-bar');
    if (!bar) return;

    const old = bar.querySelector('.char-handle');
    if (old) old.remove();

    const handle = document.createElement('div');
    handle.className = 'char-handle';
    handle.innerHTML = `
      <div class="char-handle-arrow"></div>
      <div class="char-handle-year-label"></div>
    `;
    handle.style.left = (yearToPct(handleYear) * 100) + '%';
    handle.style.pointerEvents = 'none';
    bar.appendChild(handle);

    updateHandleLabel();
  }

  function renderPlayButton() {
    const container = document.getElementById('char-timeline-container');
    if (!container) return;

    ['char-play-prev', 'char-play-btn', 'char-play-next'].forEach(id => {
      const old = document.getElementById(id);
      if (old) old.remove();
    });

    // prev 按钮
    const prev = document.createElement('button');
    prev.id = 'char-play-prev';
    prev.className = 'char-nav-btn';
    prev.textContent = '◀';
    prev.title = '上一节点';
    prev.addEventListener('click', (e) => {
      e.stopPropagation();
      jumpRelative(-1);
    });

    // 播放按钮
    const btn = document.createElement('button');
    btn.id = 'char-play-btn';
    btn.className = 'char-play-btn';
    btn.innerHTML = `<span class="char-play-label">▶ 播放</span>`;
    btn.title = '自动播放（依序点击各节点）';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePlay();
    });

    // next 按钮
    const next = document.createElement('button');
    next.id = 'char-play-next';
    next.className = 'char-nav-btn';
    next.textContent = '▶';
    next.title = '下一节点';
    next.addEventListener('click', (e) => {
      e.stopPropagation();
      jumpRelative(+1);
    });

    const header = document.getElementById('char-timeline-header');
    if (header) {
      header.appendChild(prev);
      header.appendChild(btn);
      header.appendChild(next);
    } else {
      container.insertBefore(prev, container.firstChild);
      container.insertBefore(btn, prev.nextSibling);
      container.insertBefore(next, btn.nextSibling);
    }
  }

  /** 相对跳转：-1 上一节点，+1 下一节点 */
  function jumpRelative(delta) {
    if (!character || !character.nodes || character.nodes.length === 0) {
      stopPlay();
      return;
    }
    // 如果从未播放过或无效，从 0 开始
    let baseIdx = (playCurrentIdx >= 0 && playCurrentIdx < character.nodes.length) ? playCurrentIdx : 0;
    let targetIdx = baseIdx + delta;
    // 循环：到末尾再下一个 → 0；到开头再上一个 → 末尾
    const len = character.nodes.length;
    if (targetIdx >= len) targetIdx = 0;
    if (targetIdx < 0) targetIdx = len - 1;

    playCurrentIdx = targetIdx;
    onNodeClick(targetIdx);
    if (playing) {
      // 手动跳了之后，重置计时器
      playRemaining = holdSeconds(character.nodes[targetIdx]);
    }
  }

  function updateHandleLabel() {
    const handle = document.querySelector('.char-handle');
    if (!handle) return;
    const age = character ? (handleYear - character.birth) : 0;
    const ageStr = age >= 0 ? ` · ${age}岁` : '';
    const yearLabel = handle.querySelector('.char-handle-year-label');
    if (yearLabel) yearLabel.textContent = MainTimeline.formatYear(handleYear) + ageStr;
    handle.title = `${MainTimeline.formatYear(handleYear)}${ageStr}`;
  }

  function setYear(y) {
    if (!character) return;
    handleYear = Math.max(character.birth, Math.min(character.death, y));
    renderHandle();
  }

  function getYear() { return handleYear; }

  /**
   * 渲染 timeline bar：event → 深蓝圆，track → 浅蓝圆
   */
  function renderBar() {
    const bar = document.getElementById('char-timeline-bar');
    const eventsContainer = document.getElementById('char-timeline-events');
    if (!bar || !eventsContainer) return;

    bar.querySelectorAll('.char-event-dot, .char-track-dot').forEach(n => n.remove());
    eventsContainer.innerHTML = '';

    if (!character) return;

    const total = character.death - character.birth;
    const start = character.birth;

    if (!bar.querySelector('.char-life-bg')) {
      const lifeBg = document.createElement('div');
      lifeBg.className = 'char-life-bg';
      bar.appendChild(lifeBg);

      ['出生', '逝世'].forEach((txt, i) => {
        const lbl = document.createElement('div');
        lbl.className = 'char-life-end';
        lbl.style.left = (i === 0 ? '0%' : '100%');
        lbl.textContent = txt;
        bar.appendChild(lbl);
      });
    }

    const nodes = character.nodes || [];
    nodes.forEach((node, idx) => {
      const pct = total > 0 ? ((node.year - start) / total) * 100 : 0;
      const clampedPct = Math.max(0.5, Math.min(99.5, pct));

      if (node.nodeType === 'event') {
        const dot = document.createElement('div');
        dot.className = 'char-event-dot';
        dot.style.left = clampedPct + '%';
        dot.title = `${node.title || node.subtitle}（${MainTimeline.formatYear(node.year)}）${node.label ? ' · ' + node.label : ''}`;
        dot.textContent = node.eventIndex !== undefined ? (node.eventIndex + 1) : '';
        dot.dataset.nodeIndex = idx;
        dot.addEventListener('click', (e) => {
          e.stopPropagation();
          onNodeClick(idx);
        });
        bar.appendChild(dot);

        const yearLabel = document.createElement('div');
        yearLabel.className = 'char-event-year';
        yearLabel.style.left = clampedPct + '%';
        yearLabel.textContent = MainTimeline.formatYear(node.year);
        eventsContainer.appendChild(yearLabel);
      } else {
        const dot = document.createElement('div');
        dot.className = 'char-track-dot';
        dot.style.left = clampedPct + '%';
        dot.title = `${node.label || ''}（${MainTimeline.formatYear(node.year)}）`;
        dot.dataset.nodeIndex = idx;
        dot.addEventListener('click', (e) => {
          e.stopPropagation();
          onNodeClick(idx);
        });
        bar.appendChild(dot);
      }
    });
  }

  /**
   * 统一节点点击处理
   */
  function onNodeClick(nodeIndex) {
    if (!character) return;
    const node = (character.nodes || [])[nodeIndex];
    if (!node) return;

    // 同步播放索引（如果用户手动点击了某个节点）
    if (playing) {
      playCurrentIdx = nodeIndex;
      playRemaining = holdSeconds(node);
    } else {
      playCurrentIdx = nodeIndex;
    }

    handleYear = node.year;
    renderHandle();

    emit('nodeClick', {
      character,
      nodeIndex,
      node,
      nodes: character.nodes,
    });

    if (node.nodeType === 'event' && node.eventIndex !== undefined && character.events) {
      const ev = character.events[node.eventIndex];
      if (ev) CharacterEvents.show(ev, character);
    } else {
      CharacterEvents.hide();
    }

    updatePlayLabel();
  }

  function getCharacter() { return character; }

  return {
    init,
    show,
    hide,
    getCharacter,
    on,
    setYear,
    getYear,
    togglePlay,
  };
})();
