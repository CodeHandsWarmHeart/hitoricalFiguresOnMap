#!/usr/bin/env python3
"""为项羽事件2-5生成AI图片，下载到本地，更新 characters.js"""
import urllib.request, json, os, re, shutil

API = "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image"
SIZE = "landscape_16_9"

prompts = [
    {
        "idx": 1, "file": "xiangyu_event2_kuaiji.jpg",
        "prompt": "Ancient Chinese general Xiang Yu holding a sword, young and fierce, standing in Kuaiji commandery hall just after slaying the Qin commandery governor Yin Tong, soldiers kneeling shocked, dramatic moment, ink painting style, Warring States period",
    },
    {
        "idx": 2, "file": "xiangyu_event3_julu.jpg",
        "prompt": "Xiang Yu at Julu battle, his army has sunk their boats and broken cooking pots after crossing river, holding only three days rations, charging Qin army, feudal lords kneeling at camp gate watching in awe, epic ink painting war scene, pre-Han dynasty",
    },
    {
        "idx": 3, "file": "xiangyu_event4_pengcheng.jpg",
        "prompt": "Xiang Yu's 30,000 cavalry defeating 560,000 Han troops at Pengcheng, Sui River blocked with corpses, red stained water, cavalry charging silhouette, dust storm, epic battle panorama, ink painting",
    },
    {
        "idx": 4, "file": "xiangyu_event5_gaixia.jpg",
        "prompt": "Xiang Yu at Gaixia surrounded at night, Chu songs from all directions, Lady Yu dancing with sword, campfire glow, Wujiang river ferry, Xiang Yu refusing to cross, tragic final moment, ink painting, melancholy atmosphere",
    },
]

out_dir = r"d:\website\images\portraits"
pub_dir = r"d:\website\public\images\portraits"
os.makedirs(out_dir, exist_ok=True)
os.makedirs(pub_dir, exist_ok=True)

results = []
for p in prompts:
    print(f"\n=== Event {p['idx']+1}: {p['file']} ===")
    encoded = urllib.parse.quote(p['prompt'])
    url = f"{API}?prompt={encoded}&image_size={SIZE}"
    print(f"  calling API...")
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = resp.read()

        # 检查 Content-Type
        ctype = resp.headers.get('Content-Type', '')
        print(f"  Content-Type: {ctype}, size: {len(data)}")

        # 如果是 image/jpeg 直接保存
        if 'image' in ctype:
            img_bytes = data
        else:
            # 是 markdown/html，提取 URL 然后再下载
            text = data.decode('utf-8', errors='ignore')
            m = re.search(r'\]\((https?://[^)]+)\)', text)
            if not m:
                print(f"  FAILED: no image URL. response preview: {text[:200]}")
                continue
            img_url = m.group(1)
            print(f"  got redirect URL, downloading image...")
            with urllib.request.urlopen(img_url, timeout=120) as r2:
                img_bytes = r2.read()

        dst_local = os.path.join(out_dir, p['file'])
        dst_pub = os.path.join(pub_dir, p['file'])
        with open(dst_local, 'wb') as f:
            f.write(img_bytes)
        shutil.copy2(dst_local, dst_pub)
        print(f"  ✓ saved ({len(img_bytes)} bytes)")
        results.append((p['idx'], f"images/portraits/{p['file']}"))
    except Exception as e:
        print(f"  ERROR: {e}")

print(f"\n=== Generated {len(results)} images ===")
for r in results:
    print(f"  event {r[0]+1} → {r[1]}")

# ======== 更新 characters.js ========
if results:
    js_path = r"d:\website\js\data\characters.js"
    with open(js_path, 'r', encoding='utf-8') as f:
        content = f.read()

    # 定位项羽 events 数组
    m = re.search(r'"id":\s*"项羽",[\s\S]*?"events":\s*\[', content)
    if not m:
        print("\nFAILED: can't find xiangyu events block")
    else:
        events_start = m.end()
        # 找对应的 ]
        depth = 1
        i = events_start
        while i < len(content) and depth > 0:
            if content[i] == '[': depth += 1
            elif content[i] == ']': depth -= 1
            i += 1
        events_end = i - 1  # 指向 ]

        events_block = content[events_start:events_end]

        for idx, img_path in results:
            # 在 events_block 中找第 idx 个 event（按 num 字段）
            # 先分割每个 event 对象
            # 用简单方法：找 "num": N 然后提取整个 {...}
            pat = re.compile(r'\{\s*"num":\s*' + str(idx+1) + r'\s*,[\s\S]*?\}\s*(?=,|\])')
            ev_match = pat.search(events_block)
            if not ev_match:
                print(f"  Can't find event num {idx+1}")
                continue

            ev_str = ev_match.group(0)
            block_offset = events_start
            ev_start_abs = block_offset + ev_match.start()
            ev_end_abs = block_offset + ev_match.end()

            # 替换或插入 images
            imgs_m = re.search(r'"images":\s*\[\s*\]|"images":\s*\[(?:[^\[\]]*?)\]', ev_str)
            new_imgs = f'"images": [{{"url": "{img_path}"}}]'
            if imgs_m:
                new_ev_str = ev_str[:imgs_m.start()] + new_imgs + ev_str[imgs_m.end():]
            else:
                # 插在 "text" 前
                text_m = re.search(r',\s*"text":', ev_str)
                if text_m:
                    new_ev_str = ev_str[:text_m.start()] + ', ' + new_imgs + ev_str[text_m.start():]
                else:
                    print(f"  No text field in event {idx+1}!")
                    continue

            content = content[:ev_start_abs] + new_ev_str + content[ev_end_abs:]
            print(f"  ✓ event {idx+1} → {img_path}")

        with open(js_path, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"\n  ✓ Updated characters.js")
