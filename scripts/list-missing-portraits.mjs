"""
批量生成 83 位人物的 event1 肖像（身世头像）
用 GenerateImage MCP（最小尺寸 portrait_4_3 省积分）

Usage: 在 integrated_code_mode Exec 里跑 generate_all_portraits()
"""

// ===== 先列出所有人物 + 目录结构 =====
const d = require('fs').readFileSync('d:/website/js/data/characters.js','utf8');
const arr = JSON.parse(d.match(/HISTORY_DATA\.characters = ([\s\S]+);/)[1]);

// 从已知肖像文件名推断 slug（wire-local-images.mjs 里的映射表）
const NAME_TO_SLUG = {
  '项羽':'xiangyu','刘邦':'liubang','韩信':'hanxin','张良':'zhangliang','萧何':'xiaohe',
  '范增':'fanzeng','曹操':'caocao','刘备':'liubei','孙权':'sunquan','诸葛亮':'zhugeliang',
  '周瑜':'zhouyu','司马懿':'simayi','司马迁':'simaqian','张骞':'zhangqian','苏武':'suwu',
  '霍去病':'huoqubing','班超':'banchao','杜甫':'dufu','韩愈':'hanyu','柳宗元':'liuzongyuan',
  '范仲淹':'fanzhongyan','文天祥':'wentianxiang','王阳明':'wangyangming','张居正':'zhangjuzheng',
  '戚继光':'qijiguang','徐霞客':'xiake','李贽':'lizhi','顾炎武':'guyanwu','王夫之':'wangfuzhi',
  '郑成功':'zhenggongcheng','林则徐':'linzexu','曾国藩':'zengguofan','鲁迅':'luxun',
  '胡适':'hushi','陈独秀':'chenduxiu','李大钊':'lidazhao','陶行知':'taoxingzhi',
  '晏阳初':'yanyangchu','卢作孚':'luozuofu','张伯苓':'zhangboling','梅贻琦':'meiyiqi',
  '竺可桢':'zhukezhen',
};

function makeSlug(name) {
  if (NAME_TO_SLUG[name]) return NAME_TO_SLUG[name];
  // 没在表里的：拼音首字母？或者用 id（如果 id 是英文的话）
  const c = arr.find(x => x.name === name);
  if (c && typeof c.id === 'string' && /^[a-z0-9]+$/.test(c.id)) return c.id;
  // 用 name 前几个汉字的 Unicode 码作 fallback
  return name.replace(/[^\u4e00-\u9fa5]/g, '').slice(0, 4);
}

// 筛选没肖像的人物
const NEED_PORTRAIT = [];
arr.forEach(c => {
  const slug = makeSlug(c.name);
  const portraitPath = `d:/website/images/portraits/${slug}/portrait.jpg`;
  if (!require('fs').existsSync(portraitPath)) {
    NEED_PORTRAIT.push({
      name: c.name,
      slug,
      birth: c.birth,
      death: c.death,
      dynasty: c.dynasty,
      path: portraitPath.replace(/\\/g,'/').replace(/\.jpg$/,''),  // GenerateImage path 不带扩展名
    });
  }
});

console.log(`Need portraits: ${NEED_PORTRAIT.length} / ${arr.length}`);
console.log(NEED_PORTRAIT.map(p => `  ${p.name} → ${p.slug}`).join('\n'));

return NEED_PORTRAIT;
