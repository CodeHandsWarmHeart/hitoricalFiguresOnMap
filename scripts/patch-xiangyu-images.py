"""手动 patch 项羽 events 2-5 的 images 字段"""
import re

js_path = r"d:\website\js\data\characters.js"
with open(js_path, 'r', encoding='utf-8') as f:
    content = f.read()

# 项羽 events 的范围：找到 项羽 后的 "events": [ 到对应的 ]
# 直接用字符串定位
marker = '"id": "项羽"'
pos = content.index(marker)
events_start = content.index('"events": [', pos) + len('"events": [')

# 手动数 events 对象：每个 event 以 { 开始，} 结束，中间有 "num": N
# 找到 5 个 event 的边界
results = [
    (2, 'images/portraits/xiangyu_event2_kuaiji.jpg'),
    (3, 'images/portraits/xiangyu_event3_julu.jpg'),
    (4, 'images/portraits/xiangyu_event4_pengcheng.jpg'),
    (5, 'images/portraits/xiangyu_event5_gaixia.jpg'),
]

for num, img in results:
    pat = r'("num":\s*' + str(num) + r'\s*,[\s\S]*?)"images":\s*\[\s*\]'
    new = rf'\1"images": [{{"url": "{img}"}}]'
    new_content, count = re.subn(pat, new, content, count=1)
    if count == 1:
        content = new_content
        print(f"  ✓ event {num}: images → [{img}]")
    else:
        print(f"  ✗ event {num}: not replaced")

with open(js_path, 'w', encoding='utf-8') as f:
    f.write(content)
print("\nDone.")
