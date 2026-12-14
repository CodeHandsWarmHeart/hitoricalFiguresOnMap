/**
 * 历史政权疆域数据层。
 * 只加载 scripts/import-jiangshan.mjs 提取的 GPL 政权要素；
 * 不包含 CHGIS/Hartwell 衍生的郡、州、府等 category 边界。
 */
window.HistoricalAtlas = (function() {
  const VERSION = (typeof window !== 'undefined' && window.BUILD_VERSION) ||
    (typeof BUILD_VERSION !== 'undefined' ? BUILD_VERSION : '');
  const INDEX_URL = `data/atlas/index.json${VERSION ? `?v=${encodeURIComponent(VERSION)}` : ''}`;
  const SNAPSHOT_BASE = 'data/atlas/snapshots/';
  const cache = new Map();
  let indexPromise = null;
  let index = null;

  async function loadIndex() {
    if (index) return index;
    if (!indexPromise) {
      indexPromise = fetch(INDEX_URL)
        .then(resp => {
          if (!resp.ok) throw new Error(`历史索引 HTTP ${resp.status}`);
          return resp.json();
        })
        .then(data => {
          if (!Array.isArray(data.dynasties)) throw new Error('历史索引缺少 dynasties');
          index = data;
          return data;
        })
        .catch(err => {
          indexPromise = null;
          throw err;
        });
    }
    return indexPromise;
  }

  /** 与上游一致：_findDynastyIndex 取 fromYear <= year 的最后一个朝代。 */
  function resolveFromIndex(data, year) {
    if (!data || !Number.isFinite(year) || year < -403 || year > 1949) return null;
    let dynasty = null;
    for (const d of data.dynasties) {
      if (year >= d.fromYear) dynasty = d;
    }
    if (!dynasty || year > dynasty.toYear) {
      // 秦汉、隋唐等改朝换代间隙沿用最近政权，与主时间轴的最近朝代策略一致。
      const started = data.dynasties.filter(d => d.fromYear <= year);
      if (!started.length) return null;
      dynasty = started[started.length - 1];
    }
    let phase = null;
    if (dynasty.phases && dynasty.phases.length) {
      phase = dynasty.phases.find(p => year < p.until) || dynasty.phases[dynasty.phases.length - 1];
    }
    const snap = phase?.snap || dynasty.fallbackSnap;
    if (!snap) return null;
    return {
      snap,
      dynastyKey: dynasty.key,
      dynastyTitle: dynasty.title,
      fromYear: dynasty.fromYear,
      toYear: dynasty.toYear,
      overview: phase?.overview || '',
    };
  }

  async function resolveYear(year) {
    const data = await loadIndex();
    return resolveFromIndex(data, year);
  }

  function prefetchAround(year) {
    resolveYear(year).then(route => {
      if (!route || !index) return;
      const dynasty = index.dynasties.find(d => d.key === route.dynastyKey);
      const phases = dynasty?.phases || [];
      const current = phases.findIndex(p => p.snap === route.snap);
      const neighbors = [phases[current + 1], phases[current - 1]];
      for (const phase of neighbors) {
        if (phase?.snap && !cache.has(phase.snap)) loadSnapshot(phase.snap).catch(() => {});
      }
    }).catch(() => {});
  }

  function loadSnapshot(snap) {
    if (cache.has(snap)) return cache.get(snap);
    const versionQuery = VERSION ? `?v=${encodeURIComponent(VERSION)}` : '';
    const promise = fetch(`${SNAPSHOT_BASE}${encodeURIComponent(snap)}.json${versionQuery}`)
      .then(resp => {
        if (!resp.ok) throw new Error(`历史快照 ${snap} HTTP ${resp.status}`);
        return resp.json();
      })
      .then(geo => {
        if (!geo || !Array.isArray(geo.features)) throw new Error(`历史快照 ${snap} 格式无效`);
        return geo;
      })
      .catch(err => {
        cache.delete(snap);
        throw err;
      });
    cache.set(snap, promise);
    return promise;
  }

  return { loadIndex, resolveFromIndex, resolveYear, loadSnapshot, prefetchAround };
})();

// 供无 DOM 的 Node 年份规则测试使用，不影响浏览器全局。
if (typeof module !== 'undefined' && module.exports) {
  module.exports = window.HistoricalAtlas;
}
