/**
 * 主时间轴模块
 * 负责渲染、交互、事件分发
 */

window.MainTimeline = (function() {

  // 当前年份
  let currentYear = -221; // 默认秦朝统一

  // 拖拽状态
  let isDragging = false;

  // 事件回调
  const listeners = {
    yearChange: [],
  };

  /**
   * 初始化主时间轴
   */
  function init() {
    renderDynastySegments();
    setupDrag();
    setupClick();
    updateHandle(currentYear);
  }

  /**
   * 渲染朝代分段背景
   */
  function renderDynastySegments() {
    const container = document.getElementById('timeline-dynasties');
    const bar = document.getElementById('timeline-bar');
    const start = HISTORY_DATA.TIMELINE_START;
    const end = HISTORY_DATA.TIMELINE_END;
    const total = end - start;

    container.innerHTML = '';
    bar.innerHTML = '';

    HISTORY_DATA.dynasties.forEach(dyn => {
      const left = ((dyn.start - start) / total) * 100;
      const width = ((dyn.end - dyn.start) / total) * 100;

      const seg = document.createElement('div');
      seg.className = 'dynasty-segment';
      seg.style.left = left + '%';
      seg.style.width = width + '%';
      seg.style.background = dyn.color || '#e0e0e0';
      seg.title = dyn.name;
      seg.dataset.dynasty = dyn.id;
      container.appendChild(seg);

      // 朝代名标签（只够宽才显示）
      if (width > 3) {
        const label = document.createElement('div');
        label.className = 'dynasty-label';
        label.textContent = dyn.name;
        label.style.left = left + '%';
        label.style.width = width + '%';
        container.appendChild(label);
      }
    });

    // 年份刻度
    const labelsContainer = document.getElementById('main-timeline-labels');
    labelsContainer.innerHTML = '';
    const labelSteps = [-800, -700, -500, -300, -200, -100, 0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900];
    labelSteps.forEach(y => {
      if (y < start || y > end) return;
      const left = ((y - start) / total) * 100;
      const label = document.createElement('div');
      label.className = 'year-label';
      label.style.left = left + '%';
      label.textContent = formatYear(y);
      labelsContainer.appendChild(label);
    });
  }

  /**
   * 设置拖拽
   */
  function setupDrag() {
    const track = document.getElementById('main-timeline');
    const handle = document.getElementById('main-timeline-handle');

    function onDown(e) {
      isDragging = true;
      e.preventDefault();
    }

    function onMove(e) {
      if (!isDragging) return;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      updateFromClientX(clientX);
    }

    function onUp() {
      isDragging = false;
    }

    handle.addEventListener('mousedown', onDown);
    handle.addEventListener('touchstart', onDown);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('touchmove', onMove);
    document.addEventListener('mouseup', onUp);
    document.addEventListener('touchend', onUp);
  }

  /**
   * 设置点击跳转
   */
  function setupClick() {
    const bar = document.getElementById('main-timeline');
    bar.addEventListener('click', function(e) {
      if (e.target.classList.contains('timeline-handle')) return;
      const clientX = e.clientX;
      updateFromClientX(clientX);
    });
  }

  function updateFromClientX(clientX) {
    const bar = document.getElementById('main-timeline');
    const rect = bar.getBoundingClientRect();
    let pct = (clientX - rect.left) / rect.width;
    pct = Math.max(0, Math.min(1, pct));
    const start = HISTORY_DATA.TIMELINE_START;
    const end = HISTORY_DATA.TIMELINE_END;
    const year = Math.round(start + pct * (end - start));
    setYear(year);
  }

  function updateHandle(year) {
    const start = HISTORY_DATA.TIMELINE_START;
    const end = HISTORY_DATA.TIMELINE_END;
    const pct = (year - start) / (end - start);
    const handle = document.getElementById('main-timeline-handle');
    handle.style.left = (pct * 100) + '%';
    const tooltip = document.getElementById('main-handle-tooltip');
    tooltip.textContent = formatYear(year);
  }

  /**
   * 设置年份
   */
  function setYear(year, skipNotify = false) {
    const start = HISTORY_DATA.TIMELINE_START;
    const end = HISTORY_DATA.TIMELINE_END;
    year = Math.max(start, Math.min(end, year));
    if (year !== currentYear) {
      currentYear = year;
      updateHandle(year);
      if (!skipNotify) {
        notify('yearChange', year);
      }
    }
  }

  function getYear() {
    return currentYear;
  }

  function on(event, cb) {
    if (listeners[event]) {
      listeners[event].push(cb);
    }
  }

  function notify(event, data) {
    if (listeners[event]) {
      listeners[event].forEach(cb => cb(data));
    }
  }

  function formatYear(y) {
    if (y < 0) return `前${-y}年`;
    if (y === 0) return `公元元年`;
    return `公元${y}年`;
  }

  return {
    init,
    getYear,
    setYear,
    on,
    formatYear,
  };
})();
