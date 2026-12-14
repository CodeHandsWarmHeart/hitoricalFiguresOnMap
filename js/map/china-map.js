/**
 * 中国地图渲染模块
 * 基于 ECharts，负责：
 * - 加载本地 china.json GeoJSON 并 registerMap
 * - 渲染中国地图底图
 * - 根据朝代更新省份高亮/政权分区颜色
 * - 标记人物当前位置
 * - 绘制人物活动轨迹
 */

window.ChinaMap = (function() {

  let chart = null;
  const currentMapName = 'china';
  const listeners = { provinceClick: [] };

  function on(event, cb) {
    if (listeners[event]) listeners[event].push(cb);
  }
  function emit(event, data) {
    if (listeners[event]) listeners[event].forEach(cb => cb(data));
  }

  /**
   * 省份简称 → GeoJSON 全称映射
   * DataV GeoJSON 中 feature.properties.name 使用全称
   */
  const PROVINCE_ALIAS = {
    '北京': '北京市',
    '天津': '天津市',
    '河北': '河北省',
    '山西': '山西省',
    '内蒙古': '内蒙古自治区',
    '辽宁': '辽宁省',
    '吉林': '吉林省',
    '黑龙江': '黑龙江省',
    '上海': '上海市',
    '江苏': '江苏省',
    '浙江': '浙江省',
    '安徽': '安徽省',
    '福建': '福建省',
    '江西': '江西省',
    '山东': '山东省',
    '河南': '河南省',
    '湖北': '湖北省',
    '湖南': '湖南省',
    '广东': '广东省',
    '广西': '广西壮族自治区',
    '海南': '海南省',
    '重庆': '重庆市',
    '四川': '四川省',
    '贵州': '贵州省',
    '云南': '云南省',
    '西藏': '西藏自治区',
    '陕西': '陕西省',
    '甘肃': '甘肃省',
    '青海': '青海省',
    '宁夏': '宁夏回族自治区',
    '新疆': '新疆维吾尔自治区',
    '台湾': '台湾省',
    '香港': '香港特别行政区',
    '澳门': '澳门特别行政区',
  };

  function toFullName(shortName) {
    // 已经是全称的直接返回
    if (!shortName) return shortName;
    if (PROVINCE_ALIAS[shortName]) return PROVINCE_ALIAS[shortName];
    // 如果已经包含自治区/省/市/特别行政区，视为全称
    if (/省|市|自治区|特别行政区/.test(shortName)) return shortName;
    return shortName;
  }

  /**
   * 异步初始化：加载 GeoJSON → registerMap → init echarts
   */
  async function init() {
    try {
      const resp = await fetch('js/data/china.json');
      const geoJson = await resp.json();
      echarts.registerMap(currentMapName, geoJson);
    } catch (err) {
      console.error('加载 china.json 失败：', err);
      throw err;
    }

    const dom = document.getElementById('china-map');
    chart = echarts.init(dom);
    window.addEventListener('resize', () => chart.resize());

    // 点击省份事件
    chart.on('click', (params) => {
      // seriesType === 'map' 才是省份区域点击
      if (params.seriesType === 'map' && params.name) {
        emit('provinceClick', params.name);
      }
    });

    // 基础样式的 geo（无 map 数据）
    const option = {
      backgroundColor: '#ffffff',
      tooltip: { show: false },
      geo: {
        show: true,
        map: currentMapName,
        roam: true,
        zoom: 1.2,
        scaleLimit: { min: 0.8, max: 5 },
        label: { show: false },
        itemStyle: {
          areaColor: '#ffffff',
          borderColor: '#333333',
          borderWidth: 0.8,
        },
        emphasis: { disabled: true },
        select: { disabled: true },
      },
    };
    chart.setOption(option, true);
  }

  /**
   * 根据年份更新地图（朝代版图 + 首都小红点 + 金色存活小点）
   */
  function updateByYear(year) {
    if (!chart) return;
    const dynasty = HISTORY_DATA.getDynastyByYear(year);
    updateDynastyInfo(dynasty);
    updateMapRegions(dynasty);
    updateAliveGoldDots(year, true);   // ⭐ 显示存活人物金色小点（时间轴模式）
  }

  function updateDynastyInfo(dynasty) {
    const info = document.getElementById('dynasty-info');
    info.innerHTML = '';

    const name = document.createElement('span');
    name.className = 'dynasty-name';
    name.textContent = dynasty.name;

    const years = document.createElement('span');
    years.className = 'dynasty-years';
    years.textContent = `${MainTimeline.formatYear(dynasty.start)} — ${MainTimeline.formatYear(dynasty.end)}`;

    const capital = document.createElement('span');
    capital.className = 'dynasty-capital';
    capital.textContent = `首都：${dynasty.capital}`;

    info.appendChild(name);
    info.appendChild(years);
    info.appendChild(capital);
  }

  function updateMapRegions(dynasty) {
    if (!chart) return;

    const regions = [];

    if (dynasty.sub_dynasties && dynasty.sub_dynasties.length > 0) {
      dynasty.sub_dynasties.forEach(sub => {
        sub.territory.forEach(prov => {
          regions.push({
            name: toFullName(prov),
            itemStyle: { areaColor: sub.color || '#cccccc' },
          });
        });
      });
    } else {
      dynasty.provinces.forEach(prov => {
        regions.push({
          name: toFullName(prov),
          itemStyle: { areaColor: dynasty.color || '#cccccc' },
        });
      });
    }

    // 首都小红点（改小：symbolSize 8, 涟漪 scale 1.5）
    const capitalCoord = parseCapital(dynasty.capital);
    const scatterData = [];
    if (capitalCoord) {
      scatterData.push({
        name: '首都',
        value: [...capitalCoord],
        symbolSize: 8,
        label: {
          show: true,
          formatter: dynasty.capital,
          fontSize: 10,
          position: 'top',
          color: '#d32f2f',
          fontWeight: 'bold',
        },
        itemStyle: { color: '#d32f2f', borderColor: '#fff', borderWidth: 1 },
        z: 6,
      });
    }

    const existing = chart.getOption().series || [];
    let mainMapIdx = -1;
    let capitalIdx = -1;
    existing.forEach((s, i) => {
      if (s.name === 'mainMap') mainMapIdx = i;
      if (s.name === 'capitalSeries') capitalIdx = i;
    });

    const newMainMap = {
      name: 'mainMap',
      type: 'map',
      map: currentMapName,
      geoIndex: 0,
      data: regions,
      zoom: 1.2,
    };
    const newCapital = {
      name: 'capitalSeries',
      type: 'effectScatter',
      coordinateSystem: 'geo',
      z: 7,
      data: scatterData,
      symbolSize: 8,
      rippleEffect: { brushType: 'stroke', scale: 1.5, period: 4 },
      itemStyle: { color: '#d32f2f' },
    };

    const newSeries = existing.slice();
    if (mainMapIdx >= 0) newSeries[mainMapIdx] = newMainMap;
    else newSeries.push(newMainMap);
    if (capitalIdx >= 0) newSeries[capitalIdx] = newCapital;
    else newSeries.push(newCapital);

    chart.setOption({ series: newSeries }, false);
  }

  function parseCapital(str) {
    if (!str) return null;
    const parts = str.split('·');
    const loc = HISTORY_DATA.locations[str]
      || (parts.length >= 2 ? HISTORY_DATA.locations[parts[1]] : null)
      || HISTORY_DATA.locations[parts[0]]
      || null;
    return loc;
  }

  /**
   * 地图平滑聚焦到指定坐标（最大 zoom 5，对应滚轮最大缩放）
   */
  function focusOnCoord(coord, zoom = 5) {
    if (!chart || !coord) return;
    chart.setOption({
      geo: [{ center: [...coord], zoom: zoom }],
    });
  }

  /**
   * ⭐ 金色小点系统
   * - 时间轴拖动时（isTimeline=true）：显示所有存活人物的出生地金色小点
   * - 选中人物时（isTimeline=false）：隐藏金色小点
   * - 点 = 出生地坐标，颜色 = 金色 #ffd700，symbolSize=8
   */
  function updateAliveGoldDots(year, isTimeline) {
    if (!chart) return;

    if (!isTimeline) {
      // 选中人物 → 隐藏金色小点
      updateNamedSeries({ name: 'aliveGoldDots', data: [] });
      return;
    }

    const chars = HISTORY_DATA.characters || [];
    const dotData = [];
    const seenKeys = new Set();   // 同一年份同地点多人去重

    chars.forEach(c => {
      if (c.birth == null || c.death == null) return;
      if (c.birth <= year && year <= c.death) {
        // 取 tracks[0] 出生地
        const birthTrack = (c.tracks && c.tracks.length > 0) ? c.tracks[0] : null;
        if (!birthTrack) return;
        const key = `${birthTrack.province}·${birthTrack.city}`;
        const coord = HISTORY_DATA.getLocation(key);
        if (!coord) return;
        // 同坐标只显示一个点，但多人的名字合并
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        dotData.push({
          name: c.name,
          value: [...coord],
          _birthKey: key,
        });
      }
    });

    const goldSeries = {
      name: 'aliveGoldDots',
      type: 'effectScatter',
      coordinateSystem: 'geo',
      z: 2,
      symbolSize: 8,
      data: dotData,
      itemStyle: {
        color: '#ffd700',              // 金色
        borderColor: '#fff',
        borderWidth: 1,
        opacity: 0.9,
      },
      rippleEffect: {
        brushType: 'stroke',
        scale: 2,
        period: 3,
      },
      label: {
        show: dotData.length <= 20,   // 存活人少时显示名字
        formatter: p => p.name,
        fontSize: 10,
        color: '#b8860b',
        position: 'right',
        distance: 6,
      },
      animationDurationUpdate: 600,
      animationEasingUpdate: 'cubicOut',
    };

    updateNamedSeries(goldSeries);
  }

  /**
   * 外部调用：选中人物 → 隐藏金色小点
   */
  function hideAliveGoldDots() {
    if (!chart) return;
    updateNamedSeries({ name: 'aliveGoldDots', data: [] });
  }

  /**
   * 标记人物位置（头像/圆点 + 涟漪）
   */
  function markCharacter(character, year) {
    if (!chart || !character) return;

    const trackPoint = findTrackPoint(character, year);
    if (!trackPoint) {
      removeCharacterMark();
      return;
    }

    const coord = HISTORY_DATA.getLocation(`${trackPoint.province}·${trackPoint.city}`);
    if (!coord) return;

    const markSeries = {
      name: 'characterMark',
      type: 'effectScatter',
      coordinateSystem: 'geo',
      z: 10,
      data: [{
        name: character.name,
        value: [...coord],
        symbolSize: 28,
        label: {
          show: true,
          formatter: character.name,
          fontSize: 13,
          position: 'right',
          color: '#1565c0',
          fontWeight: 'bold',
        },
        itemStyle: {
          color: '#1565c0',
          borderColor: '#ffffff',
          borderWidth: 2,
        },
        rippleEffect: { brushType: 'stroke', scale: 4, period: 3 },
      }],
    };

    updateNamedSeries(markSeries);
  }

  function removeCharacterMark() {
    if (!chart) return;
    removeNamedSeries(['characterMark']);
  }

  /**
   * 新交互：点击时间轴上的事件蓝点或轨迹小竖杠时，
   * 画【单段虚线】（上一个点位→当前点位）+ 当前点旁显示轨迹描述气泡
   *
   * @param {Object} character 人物对象（用于算岁数）
   * @param {Object|null} prevNode 上一个 timeline node（第一个点位时传 null）
   *   { province, city, year, label }
   * @param {Object} currNode 当前被点击的 timeline node
   */
  function drawSegment(character, prevNode, currNode) {
    if (!chart || !currNode) return;

    const currCoord = HISTORY_DATA.getLocation(`${currNode.province}·${currNode.city}`);
    if (!currCoord) { removePath(); return; }

    // ===== 平滑聚焦到当前节点位置（滚轮最大 zoom 5）=====
    focusOnCoord(currCoord, 5);

    // ===== 清理旧的 =====
    removePath();

    // ===== 画散点：上一个点灰色小圆 + 当前点蓝色大圆 =====
    const scatterData = [{
      name: `${MainTimeline.formatYear(currNode.year)} · ${currNode.city}`,
      value: currCoord,
      symbolSize: 10,
      itemStyle: { color: '#1565c0', borderColor: '#fff', borderWidth: 2 },
    }];

    // ===== 单段虚线（上一个点 → 当前点）=====
    if (prevNode) {
      const prevCoord = HISTORY_DATA.getLocation(`${prevNode.province}·${prevNode.city}`);
      if (prevCoord) {
        scatterData.unshift({
          name: `${MainTimeline.formatYear(prevNode.year)} · ${prevNode.city}`,
          value: prevCoord,
          symbolSize: 6,
          itemStyle: { color: '#90a4ae', borderColor: '#fff', borderWidth: 1 },
        });

        updateNamedSeries({
          name: 'charPath',
          type: 'lines',
          coordinateSystem: 'geo',
          z: 9,
          data: [{ coords: [prevCoord, currCoord] }],
          polyline: false,
          effect: {
            show: true, period: 3, trailLength: 0.25,
            symbol: 'arrow', symbolSize: 6, color: '#1565c0',
          },
          lineStyle: {
            color: '#1565c0', width: 2.5, type: 'dashed',
            opacity: 0.85, curveness: 0.2,
          },
          symbol: 'none',
        });
      }
    }

    updateNamedSeries({
      name: 'charPathPoints',
      type: 'scatter',
      coordinateSystem: 'geo',
      z: 10,
      data: scatterData,
    });

    // ===== 当前点的轨迹描述气泡（白底黑字，加大，含年份+岁数）=====
    if (currNode.label) {
      const age = character ? (currNode.year - character.birth) : 0;
      const yearStr = MainTimeline.formatYear(currNode.year);
      const ageStr = age >= 0 ? `${age}岁` : '';
      const header = `${yearStr}${ageStr ? ' · ' + ageStr : ''}`;
      const body = currNode.label.length > 30 ? currNode.label.slice(0, 29) + '…' : currNode.label;
      const fullLabel = `${header}\n${body}`;

      updateNamedSeries({
        name: 'charTrackLabel',
        type: 'scatter',
        coordinateSystem: 'geo',
        z: 11,
        data: [{
          name: currNode.label,
          value: currCoord,
          symbolSize: 0,
          label: {
            show: true,
            position: 'top',
            formatter: fullLabel,
            fontSize: 13,
            color: '#1a1a1a',       // ✨ 黑字
            distance: 10,
            backgroundColor: 'rgba(255,255,255,0.96)',  // ✨ 白底
            borderColor: '#1565c0',
            borderWidth: 2,
            padding: [8, 14],       // ✨ 加大一倍
            borderRadius: 6,
            lineHeight: 18,
            rich: {
              // 让 header（年份+岁数）加粗
              b: { fontWeight: 'bold', color: '#1565c0' },
            },
          },
        }],
      });
    }
  }

  function removePath() {
    if (!chart) return;
    removeNamedSeries(['charPath', 'charPathPoints', 'charTrackLabel']);
  }

  function clearAllMarks() {
    if (!chart) return;
    removeNamedSeries(['characterMark', 'charPath', 'charPathPoints', 'charTrackLabel']);
  }

  /**
   * 工具：按 name 增量更新 series
   * 用 replaceMerge 才能让 ECharts 真正替换 series 数组（merge 模式不会删除不存在的 series）
   */
  function updateNamedSeries(newSeries) {
    const existing = chart.getOption().series || [];
    const arr = existing.slice();
    let idx = -1;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].name === newSeries.name) { idx = i; break; }
    }
    if (idx >= 0) arr[idx] = newSeries;
    else arr.push(newSeries);
    chart.setOption({ series: arr }, { replaceMerge: ['series'] });
  }

  function removeNamedSeries(names) {
    const existing = chart.getOption().series || [];
    const filtered = existing.filter(s => !names.includes(s.name));
    chart.setOption({ series: filtered }, { replaceMerge: ['series'] });
  }

  /**
   * 根据年份在轨迹中查找位置
   */
  function findTrackPoint(character, year) {
    if (!character.tracks || character.tracks.length === 0) return null;
    const exact = character.tracks.find(t => t.year === year);
    if (exact) return exact;
    let best = null;
    let bestDist = Infinity;
    character.tracks.forEach(t => {
      if (t.year <= year) {
        const dist = year - t.year;
        if (dist < bestDist) { bestDist = dist; best = t; }
      }
    });
    return best;
  }

  return {
    init,
    on,
    updateByYear,
    markCharacter,
    removeCharacterMark,
    drawSegment,
    removePath,
    clearAllMarks,
    findTrackPoint,
    focusOnCoord,
    hideAliveGoldDots,               // ⭐ 选中人物时隐藏金色小点
    dispatchAction(action) {
      if (chart) chart.dispatchAction(action);
    },
  };
})();
