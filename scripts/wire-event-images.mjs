#!/usr/bin/env node
/**
 * wire-event-images.mjs
 * 把 GenerateImage MCP 生成的事件图 wire 到 characters.js
 * 映射表：中文字符串 id → 英文 slug 目录名
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'd:/website';
const inputPath = path.join(ROOT, 'js/data/characters.js');

// 中文→slug 目录映射
const nameToSlug = {
  '项羽':'xiangyu','刘邦':'liubang','韩信':'hanxin','张良':'zhangliang','萧何':'xiaohe',
  '范增':'fanzeng','曹操':'caocao','刘备':'liubei','孙权':'sunquan','诸葛亮':'zhugeliang',
  '周瑜':'zhouyu','司马懿':'simayi','杜甫':'dufu','韩愈':'hanyu','柳宗元':'liuzongyuan',
  '范仲淹':'fanzhongyan','文天祥':'wentianxiang','苏轼':'sushi','李清照':'liqingzhao',
  '岳飞':'yuefei','陆游':'luyou','王安石':'wanganshi','辛弃疾':'xinqiji',
  '包拯':'baozheng','欧阳修':'ouyangxiu','寇准':'kouzhun','赵匡胤':'zhaokuangyin',
  '忽必烈':'hubilie','朱元璋':'zhuyuanzhang','刘基':'liji','郑和':'zhenghe','海瑞':'hairui',
  '李时珍':'lizhenshi','王守仁':'wangyangming','努尔哈赤':'nuerhachi','玄烨':'kangxi',
  '弘历':'qianlong','纪晓岚':'jixiaolan','和珅':'heshen','林则徐':'linzexu','曾国藩':'zengguofan',
  '鲁迅':'luxun','胡适':'hushi','陈独秀':'chenduxiu','孙中山':'sunyatsen','袁世凯':'yuanshikai',
  '毛泽东':'maozedong','周恩来':'zhouenlai','邓小平':'dengxiaoping','钱学森':'qianxuesen',
  '袁隆平':'yuanlongping','张仲景':'zhongjing','华佗':'huatuo','蔡伦':'cailun','张衡':'zhangheng',
  '王羲之':'xizhi','陶渊明':'taoyuanming','顾恺之':'kaizhi','祖冲之':'chongzhi',
  '孟子':'mengzi','庄子':'zhuangzi','屈原':'quyuan','商鞅':'shangyang','孙膑':'sunbin',
  '管仲':'guanzhong','老子':'laozi','孔子':'kongzi','晏婴':'yanzi','班超':'banchao',
  '司马迁':'simaqian','蔺相如':'linxiangru','毛遂':'maosui','荆轲':'jingke',
  '鲍叔牙':'baoshuya','齐桓公':'huangong','晋文公':'wengong','平原君':'pingyuanjun',
  '信陵君':'xinlingjun','春申君':'chunshenjun','孟尝君':'mengchangjun',
};

// 读 characters.js
let src = fs.readFileSync(inputPath, 'utf8');
const match = src.match(/HISTORY_DATA\.characters = (\[[\s\S]*\]);/);
if (!match) { console.error('Cannot parse'); process.exit(1); }
const characters = JSON.parse(match[1]);

let totalWired = 0;

// 少数图片生成时的命名序号与人物标题序号不一致，按实际画面内容显式纠正。
// key = "slug/文件名"，value = events 数组下标（0=身世，1=首次亮相 …）
const CONTENT_INDEX_OVERRIDE = {
  // 刘邦：event3 是垓下合围（巅峰 idx3），event4 是未央落幕（idx4）
  'liubang/event3_liubang.jpg': 3,
  'liubang/event4_liubang.jpg': 4,
  // 韩信：event1 登坛拜将、event2 萧何月下追信，都属首次亮相 idx1；
  //       event3 井陉背水 → 成名 idx2；event4 钟室之祸 → 落幕 idx4
  'hanxin/event1_hanxin.jpg': 1,
  'hanxin/event2_hanxin.jpg': 1,
  'hanxin/event3_hanxin.jpg': 2,
  'hanxin/event4_hanxin.jpg': 4,
  // 张良：event2 圯上受书 → 首次亮相 idx1；event3 鸿门 → 成名 idx2；event4 赤松子游 → 落幕 idx4
  'zhangliang/event2_zhangliang.jpg': 1,
  'zhangliang/event3_zhangliang.jpg': 2,
  'zhangliang/event4_zhangliang.jpg': 4,
  // 萧何：event1 独收图籍 → 首次亮相 idx1；event2 月下追信 → 成名 idx2；
  //       event3 留守关中 → 巅峰 idx3；event4 自污 → 落幕 idx4
  'xiaohe/event1_xiaohe.jpg': 1,
  'xiaohe/event2_xiaohe.jpg': 2,
  'xiaohe/event3_xiaohe.jpg': 3,
  'xiaohe/event4_xiaohe.jpg': 4,
  // 范增：event4 是疽发背死/离营（落幕 idx4）
  'fanzeng/event4_fanzeng.jpg': 4,
  // 曹操：event4 是汴水/南阳中箭（首次亮相 idx1），与 event2 陈留起兵同属一个事件
  'caocao/event4_caocao.jpg': 1,
};

characters.forEach(c => {
  const slug = nameToSlug[c.name] || c.id;
  const dir = path.join(ROOT, 'images/portraits', slug);
  if (!fs.existsSync(dir)) return;

  // 清掉 idx>0 的旧事件图（parse 后本来就是空，重复运行时避免残留错误映射）；
  // idx0 保留 wire-local-images 已设置的肖像。
  c.events.forEach((evt, idx) => { if (idx > 0) evt.images = []; });

  const files = fs.readdirSync(dir)
    .filter(f => /^event\d+_.+\.jpg$/i.test(f))
    .sort();

  for (const f of files) {
    const st = fs.statSync(path.join(dir, f));
    if (st.size <= 50000) continue;

    const m = f.match(/^event(\d+)_/i);
    const fileNum = parseInt(m[1], 10);
    const key = `${slug}/${f}`;
    // 默认 eventN 对应标题中文序号 N → events[N-1]；显式映射优先
    const targetIdx = Object.prototype.hasOwnProperty.call(CONTENT_INDEX_OVERRIDE, key)
      ? CONTENT_INDEX_OVERRIDE[key]
      : fileNum - 1;

    const evt = c.events[targetIdx];
    if (!evt) continue;

    const url = `images/portraits/${slug}/${f}`;
    evt.images = evt.images || [];
    if (!evt.images.some(img => img.url === url)) {
      evt.images.push({ url, caption: evt.title });
      totalWired++;
      console.log(`  WIRE ${c.name} events[${targetIdx}] ${(evt.title||'').slice(0,12)} → ${f}`);
    }
  }
});

// 写回
const newJson = 'HISTORY_DATA.characters = ' + JSON.stringify(characters, null, 2) + ';';
src = src.replace(/HISTORY_DATA\.characters = \[[\s\S]*\];/, newJson);
fs.writeFileSync(inputPath, src, 'utf8');

console.log(`\n=== Done: wired ${totalWired} event images ===`);
