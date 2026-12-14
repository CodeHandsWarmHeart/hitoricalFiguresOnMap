import fs from 'fs';
const d = fs.readFileSync('d:/website/js/data/characters.js','utf8');
const s = d.indexOf('= [') + 2, e = d.lastIndexOf(']') + 1;
const chars = JSON.parse(d.substring(s, e));

const tasks = [];
chars.forEach(c => {
  c.events.forEach((evt, idx) => {
    if (idx === 0) return;  // 跳过肖像
    const title = (evt.title || '').replace(/^[一二三四五六七八]、/, '');
    const desc = (evt.text || '').replace(/\*\*/g, '').replace(/\[reference:\d+\]/g, '').slice(0, 120);
    
    // 跳过已经生成过的（50KB 以上）
    const dir = `d:/website/images/portraits/${c.id}`;
    if (fs.existsSync(dir)) {
      const existing = fs.readdirSync(dir).filter(f => f.startsWith(`event${idx}_`) && f.endsWith('.jpg'));
      for (const f of existing) {
        const fp = `${dir}/${f}`;
        if (fs.statSync(fp).size > 50000) {
          return;  // 已有大图，跳过
        }
      }
    }

    tasks.push({
      charId: c.id,
      charName: c.name,
      eventIndex: idx,
      title: title,
      prompt: `${c.name} ${title}，中国历史题材水墨画，写意风格，场景画面，不要人物脸部特写，宽幅`,
      path: `images/portraits/${c.id}/event${idx}_${c.id}.jpg`,
    });
  });
});

console.log(`事件图任务数 (需生成): ${tasks.length}`);
fs.writeFileSync('d:/website\_events_only.json', JSON.stringify(tasks, null, 2));

// 每组 5 个，每 20 组一组 prompt 打印方便我调 MCP
for (let i = 0; i < tasks.length; i += 5) {
  const g = tasks.slice(i, i + 5);
  fs.writeFileSync(`d:/website\_batch_${String(Math.floor(i/5)).padStart(4,'0')}.json`, JSON.stringify(g));
}
console.log(`分了 ${Math.ceil(tasks.length/5)} 个 batch 文件`);
