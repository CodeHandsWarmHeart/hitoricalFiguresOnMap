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

characters.forEach(c => {
  const slug = nameToSlug[c.name] || c.id;
  const dir = path.join(ROOT, 'images/portraits', slug);
  if (!fs.existsSync(dir)) return;

  c.events.forEach((evt, idx) => {
    if (idx === 0) return;  // 肖像已经 wire 过了
    // 找 event{idx}_*.jpg
    const files = fs.readdirSync(dir).filter(f => f.startsWith(`event${idx}_`) && f.endsWith('.jpg'));
    // 挑最大的那个（一般就是最新生成的）
    let best = null, bestSize = 0;
    for (const f of files) {
      const st = fs.statSync(path.join(dir, f));
      if (st.size > bestSize && st.size > 50000) {
        best = f;
        bestSize = st.size;
      }
    }
    if (best) {
      // 清空旧的 images，用新的
      evt.images = [{ url: `images/portraits/${slug}/${best}`, caption: evt.title }];
      totalWired++;
      console.log(`  WIRE ${c.name} evt${idx} → ${slug}/${best} (${Math.round(bestSize/1024)}KB)`);
    }
  });
});

// 写回
const newJson = 'HISTORY_DATA.characters = ' + JSON.stringify(characters, null, 2) + ';';
src = src.replace(/HISTORY_DATA\.characters = \[[\s\S]*\];/, newJson);
fs.writeFileSync(inputPath, src, 'utf8');

console.log(`\n=== Done: wired ${totalWired} event images ===`);
