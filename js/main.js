/**
 * 应用主入口
 * 协调所有模块的初始化和事件流
 */

(async function() {

  // GeoJSON 全称 → 简称（反向映射，用于点击时取省简称）
  const FULL_TO_SHORT = {};
  Object.entries({
    '北京': '北京市', '天津': '天津市', '河北': '河北省', '山西': '山西省',
    '内蒙古': '内蒙古自治区', '辽宁': '辽宁省', '吉林': '吉林省', '黑龙江': '黑龙江省',
    '上海': '上海市', '江苏': '江苏省', '浙江': '浙江省', '安徽': '安徽省',
    '福建': '福建省', '江西': '江西省', '山东': '山东省', '河南': '河南省',
    '湖北': '湖北省', '湖南': '湖南省', '广东': '广东省', '广西': '广西壮族自治区',
    '海南': '海南省', '重庆': '重庆市', '四川': '四川省', '贵州': '贵州省',
    '云南': '云南省', '西藏': '西藏自治区', '陕西': '陕西省', '甘肃': '甘肃省',
    '青海': '青海省', '宁夏': '宁夏回族自治区', '新疆': '新疆维吾尔自治区',
    '台湾': '台湾省', '香港': '香港特别行政区', '澳门': '澳门特别行政区',
  }).forEach(([short, full]) => { FULL_TO_SHORT[full] = short; });

  function fullToShort(full) {
    return FULL_TO_SHORT[full] || full;
  }

  /**
   * 根据年份 + 省简称，查询活跃/关联人物
   */
  function findCharactersInProvince(provinceShort, year) {
    const result = [];
    HISTORY_DATA.characters.forEach(c => {
      // 该人物是否在当前年份活跃？
      if (c.birth > year || c.death < year) return;
      // 轨迹里是否出现过该省份？
      const inProv = (c.tracks || []).some(t =>
        (t.province === provinceShort) && t.year <= year
      );
      // 或生于此省（没有轨迹也加入）
      const bornHere = false;
      if (inProv) {
        // 找到他在该省的最近一次记录
        const lastInProv = [...(c.tracks || [])]
          .filter(t => t.province === provinceShort && t.year <= year)
          .sort((a, b) => b.year - a.year)[0];
        result.push({
          id: c.id,
          name: c.name,
          dynasty: c.dynasty,
          birth: c.birth,
          death: c.death,
          lastYear: lastInProv ? lastInProv.year : c.birth,
          lastLabel: lastInProv ? lastInProv.label : '',
        });
      }
    });
    result.sort((a, b) => b.lastYear - a.lastYear);
    return result;
  }

  /**
   * 渲染右侧面板：省份 + 人物列表
   */
  function renderRightPanel(provinceShort, year) {
    const content = document.getElementById('right-content');
    const list = findCharactersInProvince(provinceShort, year);

    let html = '';
    html += `<h3 class="right-province-title">${provinceShort}</h3>`;
    html += `<div class="right-province-year">${MainTimeline.formatYear(year)} 活跃人物</div>`;

    if (list.length === 0) {
      html += `<div class="right-empty">该年份此省份暂无收录人物</div>`;
    } else {
      html += `<ul class="right-char-list">`;
      list.forEach(p => {
        html += `
          <li class="right-char-item" data-id="${p.id}">
            <div class="right-char-avatar">${p.name.charAt(0)}</div>
            <div class="right-char-info">
              <div class="right-char-name">${p.name}</div>
              <div class="right-char-sub">
                ${MainTimeline.formatYear(p.birth)} — ${MainTimeline.formatYear(p.death)}
              </div>
              <div class="right-char-track">${MainTimeline.formatYear(p.lastYear)} · ${p.lastLabel}</div>
            </div>
          </li>`;
      });
      html += `</ul>`;
    }

    content.innerHTML = html;

    // 点击人物 → 联动选择
    content.querySelectorAll('.right-char-item').forEach(el => {
      el.addEventListener('click', () => {
        CharacterList.select(el.dataset.id);
      });
    });
  }

    function renderCharacterProfile(character) {
      const content = document.getElementById('right-content');
      if (!character || !character.bio) return false;
      const source = character.atlasSource;
      const nodeCount = (character.nodes || []).length;
      const escape = value => String(value || '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
      })[ch]);
      content.innerHTML = `
        <h3 class="right-province-title">${escape(character.name)}</h3>
        <div class="right-province-year">${MainTimeline.formatYear(character.birth)} — ${MainTimeline.formatYear(character.death)}</div>
        <p class="character-bio">${escape(character.bio)}</p>
        <div class="character-location-status">${nodeCount ? `已收录 ${nodeCount} 个可定位节点` : '暂无可定位行迹'}</div>
        ${source ? `<a class="character-source-link" href="${source.url}" target="_blank" rel="noopener noreferrer">资料来源：江山时序 ↗</a>` : ''}
      `;
      return true;
    }

  async function boot() {
    // 等云端数据 fetch 完（没 fetch 到就用本地.js 默认值）
    if (window.__dataReady) await window.__dataReady;

    try {
      await ChinaMap.init();
    } catch (err) {
      console.error('地图初始化失败', err);
    }

    MainTimeline.init();
    CharacterList.init();

    // 记住当前选中省份
    let currentProvince = null;
    let selectedCharacter = null;
    const mobileDetails = document.getElementById('right-panel');
    const isNarrowScreen = () => window.matchMedia('(max-width: 900px)').matches;
    const openMobileDetails = () => {
      if (isNarrowScreen()) mobileDetails.classList.add('mobile-open');
    };
    document.getElementById('mobile-detail-close').addEventListener('click', () => {
      mobileDetails.classList.remove('mobile-open');
    });
    window.matchMedia('(min-width: 901px)').addEventListener('change', event => {
      if (event.matches) mobileDetails.classList.remove('mobile-open');
    });

    // 主时间轴变化：朝代地图 + 人物列表 + 刷新右侧面板
    MainTimeline.on('yearChange', (year) => {
      ChinaMap.updateByYear(year, !!selectedCharacter);
      CharacterList.updateByYear(year);
      if (!selectedCharacter && currentProvince) {
        renderRightPanel(currentProvince, year);
        if (isNarrowScreen()) openMobileDetails();
      }
    });

    // ⭐ 初始化后立即渲染当前年份（setYear 当年份未变化时不会触发 yearChange）
    const initialYear = MainTimeline.getYear();
    ChinaMap.updateByYear(initialYear);
    CharacterList.updateByYear(initialYear);

    // 地图点击省份 → 选中并更新右侧面板
    ChinaMap.on('provinceClick', (fullName) => {
      currentProvince = fullToShort(fullName);
      const year = MainTimeline.getYear();
      // 保留人物时间轴与选中状态；本次点击先显示该省人物。
      renderRightPanel(currentProvince, year);
      openMobileDetails();

      // 同时高亮省份（给 geo 加 emphasis）
      ChinaMap.dispatchAction({
        type: 'geoToggleSelect',
        seriesIndex: 0,
        name: fullName,
      });
    });

    // 点击人物列表：初始化子时间轴（不自动画轨迹，等用户点节点）
    CharacterList.on('select', (id) => {
      const c = HISTORY_DATA.characters.find(x => x.id === id);
      if (!c) return;

      selectedCharacter = c;
      ChinaMap.hideAliveGoldDots();
      CharacterPath.clear();
      CharacterEvents.hide();
      if (!renderCharacterProfile(c)) {
        document.getElementById('right-content').innerHTML = '<p class="hint">该人物暂无可展示的补充简介。</p>';
      }
      openMobileDetails();
      CharTimeline.init(c);

      if (MainTimeline.getYear() < c.birth || MainTimeline.getYear() > c.death) {
        MainTimeline.setYear(c.birth + 2);
      }
    });

    // ✨ 新交互：人物时间轴节点被点击 → 画单段虚线 + 气泡
    CharTimeline.on('nodeClick', ({ character, nodeIndex, nodes }) => {
      CharacterPath.jumpToNode(character, nodes, nodeIndex);
    });

    // 关闭人物子时间轴
    document.getElementById('char-timeline-close').addEventListener('click', () => {
      CharTimeline.hide();
      CharacterPath.clear();
      CharacterEvents.hide();
      CharacterList.deselect();
      selectedCharacter = null;
      const year = MainTimeline.getYear();
      ChinaMap.updateByYear(year);
      if (currentProvince) renderRightPanel(currentProvince, year);
      else {
        document.getElementById('right-content').innerHTML = '<p class="hint">拖动时间轴，左侧会出现该年份存活的历史人物。<br>点选人物后，下方会出现该人物专属的时间轴。</p>';
        mobileDetails.classList.remove('mobile-open');
      }
    });

    MainTimeline.setYear(-221);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    await boot();
  }
})();
