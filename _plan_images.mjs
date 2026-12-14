import fs from 'fs';
const d = fs.readFileSync('d:/website/js/data/characters.js','utf8');
const s = d.indexOf('= [') + 2, e = d.lastIndexOf(']') + 1;
const chars = JSON.parse(d.substring(s, e));

console.log('总人物:', chars.length);

let totalEvents = 0;
let needImages = 0;
const tasks = [];

chars.forEach(c => {
  c.events.forEach((evt, idx) => {
    totalEvents++;
    // 肖像已有 = events[0] 有 images，跳过肖像重生成
    const alreadyHas = evt.images && evt.images.length > 0 && evt.images[0].url && !evt.images[0].url.includes('generating');
    
    // 已有本地图片就不重复生成（省积分）
    let localFile = null;
    if (idx === 0) {
      // 肖像：images/portraits/{slug}/portrait.jpg
      localFile = `d:/website/images/portraits/${c.id}/portrait.jpg`;
    } else {
      // 事件图：images/portraits/{slug}/event{idx}_*.jpg
      const dir = `d:/website/images/portraits/${c.id}`;
      if (fs.existsSync(dir)) {
        const files = fs.readdirSync(dir).filter(f => f.startsWith(`event${idx}_`) && f.endsWith('.jpg'));
        if (files.length > 0) localFile = `${dir}/${files[0]}`;
      }
    }
    
    const alreadyExists = localFile && fs.existsSync(localFile) && fs.statSync(localFile).size > 50000;
    if (!alreadyExists) {
      needImages++;
      const title = evt.title || evt.subtitle || '';
      const desc = (evt.text || '').replace(/\*\*/g, '').replace(/\[reference:\d+\]/g, '').slice(0, 100);
      tasks.push({
        charId: c.id,
        charName: c.name,
        eventIndex: idx,
        title: title,
        desc: desc,
        prompt: `${c.name} ${title.replace(/^[一二三四五六七八]、/, '')}，中国历史人物水墨画风格，写实，竖幅立轴`,
        path: idx === 0 
          ? `images/portraits/${c.id}/portrait.jpg`
          : `images/portraits/${c.id}/event${idx}_${c.id}.jpg`,
      });
    }
  });
});

console.log('总事件:', totalEvents);
console.log('需要生成（已有本地图片跳过）:', needImages);

// 分批输出，避免单个 JSON 太长
const batchSize = 50;
for (let i = 0; i < tasks.length; i += batchSize) {
  const batch = tasks.slice(i, i + batchSize);
  const file = `d:/website\_gen_tasks_${Math.floor(i/batchSize)}.json`;
  fs.writeFileSync(file, JSON.stringify(batch, null, 2));
  console.log(`\nBatch ${Math.floor(i/batchSize)} (${batch.length} tasks): ${file}`);
  batch.forEach(t => console.log(`  [${t.eventIndex}] ${t.charName} - ${t.title.replace(/^[一二三四五六七八]、/, '').slice(0,20)}`));
}
