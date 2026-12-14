import fs from 'fs';
const d = fs.readFileSync('d:/website/js/data/characters.js','utf8');
const start = d.indexOf('= [') + 2;
const end = d.lastIndexOf(']') + 1;
const arr = JSON.parse(d.substring(start, end));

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
  '毛泽东':'maozedong','周恩来':'zhouenlai','邓小平':'dengxiaoping','钱学森':'qianxuesen',
  '邓稼先':'dengjiaxian','袁隆平':'yuanlongping','李四光':'lisiguang','华罗庚':'huagelueng',
  '詹天佑':'zhantianyou','梁启超':'liangqichao','孙中山':'sunyatsen','黄兴':'huangxing',
  '宋教仁':'songjiaoren','蔡锷':'caie','袁世凯':'yuanshikai','段祺瑞':'duanqirui',
  '蔡元培':'caiapeiyuan','林徽因':'linhuiyin','张学良':'zhangxueliang',
  '朱元璋':'zhuyuanzhang','刘基':'liji','朱棣':'zhudi','郑和':'zhenghe','于谦':'yuqian',
  '王守仁':'wangshouren','海瑞':'hairui','李时珍':'lizhenshi',
  '努尔哈赤':'nuerhachi','皇太极':'huangtaiji','玄烨':'kangxi','胤禛':'yongzheng',
  '弘历':'qianlong','纪晓岚':'jixiaolan','和珅':'heshen','左宗棠':'zuozongtang',
  '赵匡胤':'zhaokuangyin','寇准':'kouzhun','包拯':'baozheng','欧阳修':'ouyangxiu',
  '苏轼':'sushi','李清照':'liqingzhao','岳飞':'yuefei','陆游':'luyou','王安石':'wanganshi',
  '辛弃疾':'xinqiji','沈括':'shenkuo','晏殊':'yanshu','张载':'zhangzai',
  '忽必烈':'hubilie','耶律楚材':'yeluchucai','郭守敬':'guoshoujing','关汉卿':'guanhanqing',
  '马可·波罗':'makeboluo',
};

let need = [];
arr.forEach(c => {
  const slug = NAME_TO_SLUG[c.name] || (typeof c.id==='string' && /^[a-z0-9]+$/.test(c.id) ? c.id : null);
  if (!slug) return;
  const p = 'd:/website/images/portraits/' + slug + '/portrait.jpg';
  if (!fs.existsSync(p)) need.push({ name: c.name, slug, birth: c.birth, death: c.death, dynasty: c.dynasty });
});

console.log('=== NEED', need.length, 'PORTRAITS ===');
for (const n of need) console.log(`  ${n.name} (${n.slug})`);

fs.writeFileSync('d:/website/scripts/need-portraits.json', JSON.stringify(need, null, 2));
console.log('\nWrote need-portraits.json');
