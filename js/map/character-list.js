/**
 * 左侧历史人物列表模块
 * 根据主时间轴年份，筛选存活人物
 * 支持点击选中、排序
 */

window.CharacterList = (function() {

  let selectedId = null;
  let characters = [];
  let listeners = { select: [] };

  function init() {
    characters = HISTORY_DATA.characters;
  }

  /**
   * 根据年份更新列表
   */
  function updateByYear(year) {
    const container = document.getElementById('character-list');
    const count = document.getElementById('character-count');
    container.innerHTML = '';

    // 筛选存活人物
    const alive = characters.filter(c => {
      // 出生年可能是公元前（负数），死亡年也是
      if (c.birth > year) return false; // 还没出生
      if (c.death < year) return false; // 已经死了
      return true;
    });

    count.textContent = `${alive.length} 人`;

    if (alive.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-hint';
      empty.textContent = '该年份暂无收录的历史人物';
      container.appendChild(empty);
      return;
    }

    // 按出生年排序
    alive.sort((a, b) => a.birth - b.birth);

    alive.forEach(c => {
      const item = document.createElement('div');
      item.className = 'char-item';
      if (c.id === selectedId) item.classList.add('selected');
      item.dataset.id = c.id;

      const avatar = document.createElement('div');
      avatar.className = 'char-avatar';
      avatar.textContent = c.name.charAt(0);

      const info = document.createElement('div');
      info.className = 'char-info';

      const nameLine = document.createElement('div');
      nameLine.className = 'char-name-line';
      const nameEl = document.createElement('span');
      nameEl.className = 'char-name';
      nameEl.textContent = c.name;
      const lifeEl = document.createElement('span');
      lifeEl.className = 'char-life';
      lifeEl.textContent = `${MainTimeline.formatYear(c.birth)} — ${MainTimeline.formatYear(c.death)}`;
      nameLine.appendChild(nameEl);
      nameLine.appendChild(lifeEl);

      const dynastyEl = document.createElement('div');
      dynastyEl.className = 'char-dynasty';
      const dynasty = HISTORY_DATA.dynasties.find(d => d.id === c.dynasty);
      dynastyEl.textContent = dynasty ? dynasty.name : '';

      info.appendChild(nameLine);
      info.appendChild(dynastyEl);

      item.appendChild(avatar);
      item.appendChild(info);

      item.addEventListener('click', () => {
        select(c.id);
      });

      container.appendChild(item);
    });
  }

  function select(id) {
    selectedId = id;
    // 更新列表选中样式
    document.querySelectorAll('.char-item').forEach(el => {
      el.classList.toggle('selected', el.dataset.id === id);
    });
    // 通知
    listeners.select.forEach(cb => cb(id));
  }

  function deselect() {
    selectedId = null;
    document.querySelectorAll('.char-item').forEach(el => {
      el.classList.remove('selected');
    });
  }

  function getSelected() {
    return characters.find(c => c.id === selectedId) || null;
  }

  function on(event, cb) {
    if (listeners[event]) listeners[event].push(cb);
  }

  return {
    init,
    updateByYear,
    select,
    deselect,
    getSelected,
    on,
  };
})();
