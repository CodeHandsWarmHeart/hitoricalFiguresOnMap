/** 数据查询辅助函数：JSON 覆盖原始数组后仍保持可用。 */
(function() {
  const DATA = window.HISTORY_DATA = window.HISTORY_DATA || {};

  DATA.getDynastyByYear = function(year) {
    const dynasties = this.dynasties || [];
    for (const dynasty of dynasties) {
      if (year >= dynasty.start && year <= dynasty.end) return dynasty;
    }
    let nearest = dynasties[0] || null;
    let minDist = nearest ? Math.min(Math.abs(year - nearest.start), Math.abs(year - nearest.end)) : Infinity;
    for (const dynasty of dynasties) {
      const dist = Math.min(Math.abs(year - dynasty.start), Math.abs(year - dynasty.end));
      if (dist < minDist) {
        minDist = dist;
        nearest = dynasty;
      }
    }
    return nearest;
  };

  DATA.getLocation = function(key) {
    if (!key) return null;
    const locations = this.locations || {};
    if (locations[key]) return locations[key];
    // 兼容“省·市”与“省·县”的空格差异。
    const normalized = String(key).replace(/\s+/g, '');
    for (const [name, coord] of Object.entries(locations)) {
      if (name.replace(/\s+/g, '') === normalized) return coord;
    }
    return null;
  };

  DATA.TIMELINE_START = -841;
  DATA.TIMELINE_END = 1949;
})();
