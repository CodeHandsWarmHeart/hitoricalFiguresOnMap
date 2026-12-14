/**
 * 朝代时间轴数据
 * 中国有准确历史记载从公元前841年（国人暴动，共和行政）开始
 * 到1949年新中国成立
 * 每个朝代包含：起止年、名称、首都、版图范围（用省份近似表示）
 */

window.HISTORY_DATA = window.HISTORY_DATA || {};

HISTORY_DATA.dynasties = [
  {
    id: 'westernzhou',
    name: '西周晚期',
    start: -841,
    end: -771,
    capital: '陕西·西安',
    provinces: ['陕西', '河南', '山西', '甘肃', '山东'],
    color: '#e8d5b7',
    sub_dynasties: [],
  },
  {
    id: 'chunqiu',
    name: '春秋',
    start: -770,
    end: -476,
    capital: '河南·洛阳',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '江苏', '安徽', '浙江', '湖北'],
    color: '#d4e6a5',
    sub_dynasties: [
      { id: 'qi', name: '齐', territory: ['山东'], color: '#f6b26b' },
      { id: 'lu', name: '鲁', territory: ['山东'], color: '#f6b26b' },
      { id: 'jin', name: '晋', territory: ['山西'], color: '#93c47d' },
      { id: 'chu', name: '楚', territory: ['湖北', '湖南'], color: '#c27ba0' },
      { id: 'qin', name: '秦', territory: ['陕西', '甘肃'], color: '#e06666' },
      { id: 'wu', name: '吴', territory: ['江苏'], color: '#6fa8dc' },
      { id: 'yue', name: '越', territory: ['浙江'], color: '#b4a7d6' },
    ],
  },
  {
    id: 'zhanguo',
    name: '战国',
    start: -475,
    end: -221,
    capital: '河南·洛阳',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '辽宁'],
    color: '#b4a7d6',
    sub_dynasties: [
      { id: 'qin', name: '秦', territory: ['陕西', '甘肃', '四川'], color: '#e06666' },
      { id: 'qi', name: '齐', territory: ['山东'], color: '#f6b26b' },
      { id: 'yan', name: '燕', territory: ['河北', '辽宁'], color: '#76a5af' },
      { id: 'zhao', name: '赵', territory: ['河北', '山西'], color: '#6fa8dc' },
      { id: 'wei', name: '魏', territory: ['河南', '山西'], color: '#ffd966' },
      { id: 'han', name: '韩', territory: ['河南'], color: '#b4a7d6' },
      { id: 'chu', name: '楚', territory: ['湖北', '湖南', '江苏', '安徽'], color: '#c27ba0' },
    ],
  },
  {
    id: 'qin',
    name: '秦',
    start: -221,
    end: -207,
    capital: '陕西·咸阳',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '辽宁', '福建', '江西', '广西', '广东'],
    color: '#cc0000',
    sub_dynasties: [],
  },
  {
    id: 'han',
    name: '西汉',
    start: -202,
    end: 8,
    capital: '陕西·西安',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '辽宁', '福建', '江西', '广西', '广东', '云南', '贵州', '新疆'],
    color: '#d9ead3',
    sub_dynasties: [],
  },
  {
    id: 'xinhān',
    name: '新莽',
    start: 9,
    end: 23,
    capital: '陕西·西安',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '辽宁', '福建', '江西', '广西', '广东', '云南', '贵州'],
    color: '#c9daf8',
    sub_dynasties: [],
  },
  {
    id: 'donghan',
    name: '东汉',
    start: 25,
    end: 220,
    capital: '河南·洛阳',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '辽宁', '福建', '江西', '广西', '广东', '云南', '贵州'],
    color: '#d9ead3',
    sub_dynasties: [],
  },
  {
    id: 'sanguo',
    name: '三国',
    start: 220,
    end: 280,
    capital: '河南·洛阳 / 四川·成都 / 江苏·南京',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '辽宁', '福建', '江西', '广西', '广东', '云南', '贵州'],
    color: '#999999',
    sub_dynasties: [
      { id: 'wei', name: '曹魏', territory: ['陕西', '河南', '山东', '山西', '河北', '甘肃', '辽宁'], color: '#4a86e8' },
      { id: 'shu', name: '蜀汉', territory: ['四川', '云南', '贵州'], color: '#ff9900' },
      { id: 'wu', name: '东吴', territory: ['江苏', '安徽', '浙江', '湖北', '湖南', '福建', '江西', '广西', '广东'], color: '#cc9900' },
    ],
  },
  {
    id: 'xijin',
    name: '西晋',
    start: 266,
    end: 316,
    capital: '河南·洛阳',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '辽宁', '福建', '江西', '广西', '广东', '云南', '贵州'],
    color: '#b4d0e7',
    sub_dynasties: [],
  },
  {
    id: 'dongjin',
    name: '东晋·十六国',
    start: 317,
    end: 420,
    capital: '江苏·南京',
    provinces: ['江苏', '安徽', '浙江', '湖北', '湖南', '福建', '江西', '广西', '广东', '云南'],
    color: '#a2c4c9',
    sub_dynasties: [
      { id: 'dongjin', name: '东晋', territory: ['江苏', '安徽', '浙江', '湖北', '湖南', '福建', '江西', '广西', '广东', '云南'], color: '#4a86e8' },
      { id: 'shi', name: '前赵/后赵', territory: ['陕西', '山西', '河北'], color: '#996600' },
      { id: 'yan', name: '前燕', territory: ['辽宁', '河北'], color: '#cc9966' },
      { id: 'qin', name: '前秦', territory: ['陕西', '甘肃', '四川'], color: '#e06666' },
    ],
  },
  {
    id: 'nanbei',
    name: '南北朝',
    start: 420,
    end: 589,
    capital: '江苏·南京 / 河南·洛阳',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '福建', '江西', '广西', '广东', '云南'],
    color: '#e5989b',
    sub_dynasties: [
      { id: 'nan', name: '南朝（宋齐梁陈）', territory: ['江苏', '安徽', '浙江', '湖北', '湖南', '福建', '江西', '广西', '广东', '云南'], color: '#4a86e8' },
      { id: 'bei', name: '北朝（北魏/齐/周）', territory: ['陕西', '河南', '山东', '山西', '河北', '甘肃'], color: '#996600' },
    ],
  },
  {
    id: 'sui',
    name: '隋',
    start: 581,
    end: 618,
    capital: '陕西·西安',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '福建', '江西', '广西', '广东', '云南', '贵州'],
    color: '#f6b26b',
    sub_dynasties: [],
  },
  {
    id: 'tang',
    name: '唐',
    start: 618,
    end: 907,
    capital: '陕西·西安',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '辽宁', '福建', '江西', '广西', '广东', '云南', '贵州', '新疆', '西藏'],
    color: '#f9cb9c',
    sub_dynasties: [],
  },
  {
    id: 'wudai',
    name: '五代十国',
    start: 907,
    end: 960,
    capital: '河南·开封 / 江苏·南京',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '福建', '江西', '广西', '广东', '云南'],
    color: '#d9d2e9',
    sub_dynasties: [
      { id: 'liang', name: '后梁', territory: ['河南', '山东'], color: '#999999' },
      { id: 'tang', name: '后唐/晋/汉/周', territory: ['陕西', '山西', '河北'], color: '#ff9966' },
      { id: 'song', name: '南唐', territory: ['江苏', '安徽', '江西'], color: '#4a86e8' },
      { id: 'shu', name: '前蜀/后蜀', territory: ['四川'], color: '#ffcc66' },
      { id: 'chu', name: '马楚', territory: ['湖南'], color: '#cc99ff' },
      { id: 'yue', name: '吴越', territory: ['浙江'], color: '#66cccc' },
    ],
  },
  {
    id: 'beiSong',
    name: '北宋',
    start: 960,
    end: 1127,
    capital: '河南·开封',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '福建', '江西', '广西', '广东', '云南', '贵州'],
    color: '#cfe2f3',
    sub_dynasties: [
      { id: 'song', name: '北宋', territory: ['陕西', '河南', '山东', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '福建', '江西', '广西', '广东', '云南', '贵州'], color: '#4a86e8' },
      { id: 'liao', name: '辽', territory: ['辽宁', '河北', '山西北部', '内蒙古'], color: '#996600' },
      { id: 'xiXia', name: '西夏', territory: ['甘肃', '宁夏'], color: '#cc9966' },
    ],
  },
  {
    id: 'nanSong',
    name: '南宋·金',
    start: 1127,
    end: 1279,
    capital: '浙江·杭州',
    provinces: ['江苏', '安徽', '浙江', '湖北', '湖南', '四川', '福建', '江西', '广西', '广东', '云南', '贵州'],
    color: '#d299c2',
    sub_dynasties: [
      { id: 'song', name: '南宋', territory: ['江苏', '安徽', '浙江', '湖北', '湖南', '四川', '福建', '江西', '广西', '广东', '云南', '贵州'], color: '#4a86e8' },
      { id: 'jin', name: '金', territory: ['陕西', '河南', '山东', '山西', '河北', '辽宁'], color: '#996600' },
      { id: 'xiXia', name: '西夏', territory: ['甘肃', '宁夏'], color: '#cc9966' },
    ],
  },
  {
    id: 'yuan',
    name: '元',
    start: 1271,
    end: 1368,
    capital: '北京·北京',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '北京', '天津', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '辽宁', '福建', '江西', '广西', '广东', '云南', '贵州', '新疆', '西藏', '内蒙古', '黑龙江', '吉林'],
    color: '#ffd700',
    sub_dynasties: [],
  },
  {
    id: 'ming',
    name: '明',
    start: 1368,
    end: 1644,
    capital: '江苏·南京 → 北京·北京',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '北京', '天津', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '辽宁', '福建', '江西', '广西', '广东', '云南', '贵州', '新疆', '西藏'],
    color: '#f4cccc',
    sub_dynasties: [],
  },
  {
    id: 'qing',
    name: '清',
    start: 1644,
    end: 1912,
    capital: '北京·北京',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '北京', '天津', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '辽宁', '福建', '江西', '广西', '广东', '云南', '贵州', '新疆', '西藏', '内蒙古', '黑龙江', '吉林', '海南', '青海', '宁夏'],
    color: '#d5a6bd',
    sub_dynasties: [],
  },
  {
    id: 'minguo',
    name: '中华民国',
    start: 1912,
    end: 1949,
    capital: '北京·北京 → 江苏·南京',
    provinces: ['陕西', '河南', '山东', '山西', '河北', '北京', '天津', '江苏', '安徽', '浙江', '湖北', '湖南', '四川', '甘肃', '辽宁', '福建', '江西', '广西', '广东', '云南', '贵州', '新疆', '西藏', '内蒙古', '黑龙江', '吉林', '海南', '青海', '宁夏'],
    color: '#b6d7a8',
    sub_dynasties: [],
  },
];

/**
 * 根据年份获取对应的朝代
 */
HISTORY_DATA.getDynastyByYear = function(year) {
  // year 可以是负数（公元前）
  for (const dynasty of this.dynasties) {
    if (year >= dynasty.start && year <= dynasty.end) {
      return dynasty;
    }
  }
  // 没有找到，找最近的
  let nearest = this.dynasties[0];
  let minDist = Math.abs(year - nearest.start);
  for (const dynasty of this.dynasties) {
    const dist = Math.min(Math.abs(year - dynasty.start), Math.abs(year - dynasty.end));
    if (dist < minDist) {
      minDist = dist;
      nearest = dynasty;
    }
  }
  return nearest;
};

/**
 * 时间轴范围
 */
HISTORY_DATA.TIMELINE_START = -841;
HISTORY_DATA.TIMELINE_END = 1949;
