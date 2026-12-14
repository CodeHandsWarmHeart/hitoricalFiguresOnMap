#!/usr/bin/env node
/**
 * wire-local-images.mjs
 * 把每个事件的 evt_1 对应的 images[] 替换成本地 portraits 目录下的 AI 生成图
 * 如果 portraits 下没有某人物，就保留原来的（或清空）
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const inputPath = path.resolve(projectRoot, process.argv[2] || 'js/data/characters.js');
const portraitsDir = path.resolve(projectRoot, 'images/portraits');

// 人名 → 文件名 的映射（手动维护，因为 GenerateImage 用的是拼音简写）
const nameToFile = {
  // 楚汉三国
  '项羽': 'xiangyu.jpg', '刘邦': 'liubang.jpg', '韩信': 'hanxin.jpg',
  '张良': 'zhangliang.jpg', '萧何': 'xiaohe.jpg', '范增': 'fanzeng.jpg',
  '曹操': 'caocao.jpg', '刘备': 'liubei.jpg', '孙权': 'sunquan.jpg',
  '诸葛亮': 'zhugeliang.jpg', '周瑜': 'zhouyu.jpg', '司马懿': 'simayi.jpg',
  '司马迁': 'simaqian.jpg', '张骞': 'zhangqian.jpg', '苏武': 'suwu.jpg',
  '霍去病': 'huoqubing.jpg', '班超': 'banchao.jpg',
  // 唐宋明清（旧）
  '杜甫': 'dufu.jpg', '韩愈': 'hanyu.jpg', '柳宗元': 'liuzongyuan.jpg',
  '范仲淹': 'fanzhongyan.jpg', '文天祥': 'wentianxiang.jpg',
  '王阳明': 'wangyangming.jpg', '张居正': 'zhangjuzheng.jpg',
  '戚继光': 'qijiguang.jpg', '徐霞客': 'xiake.jpg', '李贽': 'lizhi.jpg',
  '顾炎武': 'guyanwu.jpg', '王夫之': 'wangfuzhi.jpg', '郑成功': 'zhenggongcheng.jpg',
  '林则徐': 'linzexu.jpg', '曾国藩': 'zengguofan.jpg',
  // 近代民国（旧）
  '鲁迅': 'luxun.jpg', '胡适': 'hushi.jpg', '陈独秀': 'chenduxiu.jpg',
  '李大钊': 'lidazhao.jpg', '陶行知': 'taoxingzhi.jpg',
  '晏阳初': 'yanyangchu.jpg', '卢作孚': 'luozuofu.jpg',
  '张伯苓': 'zhangboling.jpg', '梅贻琦': 'meiyiqi.jpg', '竺可桢': 'zhukezhen.jpg',
  // 元朝（新补）
  '忽必烈': 'hubilie.jpg', '耶律楚材': 'yeluchucai.jpg',
  '郭守敬': 'guoshoujing.jpg', '关汉卿': 'guanhanqing.jpg',
  '马可·波罗': 'makeboluo.jpg',
  // 明朝（新补）
  '朱元璋': 'zhuyuanzhang.jpg', '刘基': 'liji.jpg', '朱棣': 'zhudi.jpg',
  '郑和': 'zhenghe.jpg', '于谦': 'yuqian.jpg', '海瑞': 'hairui.jpg',
  '李时珍': 'lizhenshi.jpg', '王守仁': 'wangyangming.jpg',
  // 清朝（新补）
  '努尔哈赤': 'nuerhachi.jpg', '皇太极': 'huangtaiji.jpg',
  '玄烨': 'kangxi.jpg', '胤禛': 'yongzheng.jpg', '弘历': 'qianlong.jpg',
  '纪晓岚': 'jixiaolan.jpg', '和珅': 'heshen.jpg', '左宗棠': 'zuozongtang.jpg',
  // 宋朝（新补）
  '赵匡胤': 'zhaokuangyin.jpg', '寇准': 'kouzhun.jpg', '包拯': 'baozheng.jpg',
  '欧阳修': 'ouyangxiu.jpg', '苏轼': 'sushi.jpg', '李清照': 'liqingzhao.jpg',
  '岳飞': 'yuefei.jpg', '陆游': 'luyou.jpg', '王安石': 'wanganshi.jpg',
  '辛弃疾': 'xinqiji.jpg', '沈括': 'shenkuo.jpg', '晏殊': 'yanshu.jpg', '张载': 'zhangzai.jpg',
  // 近代（新补）
  '毛泽东': 'maozedong.jpg', '周恩来': 'zhouenlai.jpg', '邓小平': 'dengxiaoping.jpg',
  '钱学森': 'qianxuesen.jpg', '邓稼先': 'dengjiaxian.jpg', '袁隆平': 'yuanlongping.jpg',
  '李四光': 'lisiguang.jpg', '华罗庚': 'huagelueng.jpg', '詹天佑': 'zhantianyou.jpg',
  '梁启超': 'liangqichao.jpg',
  // 民国（新补）
  '孙中山': 'sunyatsen.jpg', '黄兴': 'huangxing.jpg', '宋教仁': 'songjiaoren.jpg',
  '蔡锷': 'caie.jpg', '袁世凯': 'yuanshikai.jpg', '段祺瑞': 'duanqirui.jpg',
  '蔡元培': 'caiapeiyuan.jpg', '林徽因': 'linhuiyin.jpg', '张学良': 'zhangxueliang.jpg',
};

let src = fs.readFileSync(inputPath, 'utf8');
const match = src.match(/HISTORY_DATA\.characters = (\[[\s\S]*\]);/);
if (!match) { console.error('Cannot parse'); process.exit(1); }
const characters = JSON.parse(match[1]);

let wired = 0;
characters.forEach(c => {
  // 名字规范化：去掉括号内的别名/庙号，如 "忽必烈（元世祖）" → "忽必烈"
  const canonicalName = c.name.replace(/[（(].*?[)）]/g, '').trim();
  const fname = nameToFile[c.name] || nameToFile[canonicalName];
  if (!fname) { console.log(`  SKIP (no mapping): ${c.name}`); return; }
  const slug = fname.replace('.jpg','');
  const portraitFile = path.join(portraitsDir, slug, 'portrait.jpg');
  if (!fs.existsSync(portraitFile)) { console.log(`  SKIP (file missing): ${slug}/portrait.jpg`); return; }

  // events[0] = evt_1 = 事件1（肖像）
  if (!c.events || !c.events[0]) { console.log(`  SKIP (no events[0]): ${c.name}`); return; }
  const ev1 = c.events[0];
  const url = `images/portraits/${fname}`;

  ev1.images = [{
    url: `images/portraits/${fname.replace('.jpg','')}/portrait.jpg`,
    alt: `${c.name} 肖像`,
    caption: `AI 生成 · 基于传统工笔肖像风格`,
  }];
  wired++;
});

// 其他事件清空 images（Wikimedia 全挂了），留空比显示"加载失败"好
let cleared = 0;
characters.forEach(c => {
  c.events.forEach((ev, i) => {
    if (i > 0 && ev.images && ev.images.length > 0) {
      // 如果 URL 还包含 wikipedia，清掉
      ev.images = ev.images.filter(img => !/wikipedia|wikimedia/.test(img.url || ''));
      if (ev.images.length === 0) { cleared++; }
    }
  });
});

let newSrc = src.replace(
  /HISTORY_DATA\.characters = \[[\s\S]*\];/,
  `HISTORY_DATA.characters = ${JSON.stringify(characters, null, 2)};`
);
fs.writeFileSync(inputPath, newSrc, 'utf8');
console.log(`[wire] ${wired} events wired to local portraits`);
console.log(`[wire] ${cleared} broken Wikimedia URLs removed`);
