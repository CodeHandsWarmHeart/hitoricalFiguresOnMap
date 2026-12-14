import fs from 'fs';

const batchFiles = fs.readdirSync('d:/website').filter(f => f.startsWith('_gen_tasks_') && f.endsWith('.json'));
batchFiles.sort();

let allTasks = [];
batchFiles.forEach(f => {
  const arr = JSON.parse(fs.readFileSync(`d:/website/${f}`, 'utf8'));
  allTasks = allTasks.concat(arr);
});

// 只保留 eventIndex >= 1（事件图，跳过肖像）
// 去重：避免多次运行 plan 产生重复
const seenPaths = new Set();
const eventOnly = [];
for (const t of allTasks) {
  if (t.eventIndex >= 1 && !seenPaths.has(t.path)) {
    seenPaths.add(t.path);
    eventOnly.push(t);
  }
}

fs.writeFileSync('d:/website\_events_only.json', JSON.stringify(eventOnly, null, 2));
console.log(`事件图任务数 (去重后): ${eventOnly.length}`);

// 分组，每 10 个一组方便我快速调用
for (let i = 0; i < eventOnly.length; i += 10) {
  const group = eventOnly.slice(i, i + 10);
  console.log(`\n=== GROUP ${Math.floor(i/10)} (${group.length}) ===`);
  group.forEach(t => {
    console.log(`  [${t.eventIndex}] ${t.charName} - ${t.title.replace(/^[一二三四五六七八]、/, '').slice(0,25)}`);
  });
}
