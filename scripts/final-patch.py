"""最后一步：patch 项羽事件2-5的 images"""
import re
pairs = [
    (2, 'images/portraits/xiangyu_event2_kuaiji.jpg'),
    (3, 'images/portraits/xiangyu_event3_julu.jpg'),
    (4, 'images/portraits/xiangyu_event4_pengcheng.jpg'),
    (5, 'images/portraits/xiangyu_event5_gaixia.jpg'),
]
path = r'd:\website\js\data\characters.js'
with open(path, 'r', encoding='utf-8') as f: content = f.read()
for num, url in pairs:
    pat = r'("num":\s*' + str(num) + r'\s*,[\s\S]*?)"images":\s*\[[^\]]*\]'
    new = rf'\1"images": [{{"url": "{url}"}}]'
    content, n = re.subn(pat, new, content, count=1)
    print(f'event {num}: {"✓" if n==1 else "✗ count=" + str(n)}')
with open(path, 'w', encoding='utf-8') as f: f.write(content)
