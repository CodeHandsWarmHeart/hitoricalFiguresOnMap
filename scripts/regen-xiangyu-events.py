#!/usr/bin/env python3
"""重新生成项羽事件2-5的图片，用 portrait_4_3 比例"""
import urllib.request, urllib.parse, os, shutil, re, time

API = "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image"
SIZE = "portrait_4_3"

prompts = [
    (1, "xiangyu_event2_kuaiji.jpg",
     "A dramatic historical painting of Xiang Yu in Kuaiji commandery hall, young fierce general holding sword, just having slain Qin commandery governor Yin Tong, soldiers shocked kneeling, ancient Chinese ink and color painting, Warring States period style, vertical composition"),
    (2, "xiangyu_event3_julu.jpg",
     "Xiang Yu at Julu battle crossing river, boats burning behind him cooking pots broken, only three days rations left, leading army to charge Qin forces, feudal lords watching from camp gate in awe, epic Chinese war painting, dramatic vertical composition"),
    (3, "xiangyu_event4_pengcheng.jpg",
     "Xiang Yu's 30,000 cavalry routing 560,000 Han troops at Pengcheng, Sui River blocked with corpses red stained water, silhouettes of charging horsemen dust storm, epic Chinese historical battle painting, vertical composition"),
    (4, "xiangyu_event5_gaixia.jpg",
     "Xiang Yu surrounded at Gaixia at night, Chu songs from all directions, Lady Yu dancing with sword, campfire glow, Wujiang river ferry in background, tragic final moment, melancholy ink painting style, vertical composition"),
]

out_dir = r"d:\website\images\portraits"
pub_dir = r"d:\website\public\images\portraits"
os.makedirs(out_dir, exist_ok=True)

results = []
for idx, fname, prompt in prompts:
    print(f"\n=== Event {idx+1}: {fname} ===")
    encoded = urllib.parse.quote(prompt)
    url = f"{API}?prompt={encoded}&image_size={SIZE}"
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=90) as resp:
                data = resp.read()
            ctype = resp.headers.get('Content-Type', '')
            if 'image' not in ctype:
                print(f"  attempt {attempt+1}: content-type={ctype}, trying to extract URL...")
                text = data.decode('utf-8', errors='ignore')
                m = re.search(r'\]\((https?://[^)]+)\)', text)
                if m:
                    with urllib.request.urlopen(m.group(1), timeout=120) as r2:
                        data = r2.read()
                else:
                    print(f"  No image URL found. Preview: {text[:120]}")
                    time.sleep(2); continue

            dst = os.path.join(out_dir, fname)
            with open(dst, 'wb') as f:
                f.write(data)
            shutil.copy2(dst, os.path.join(pub_dir, fname))
            print(f"  ✓ saved ({len(data)} bytes, attempt {attempt+1})")
            results.append((idx, f"images/portraits/{fname}"))
            break
        except Exception as e:
            print(f"  attempt {attempt+1} FAILED: {e}")
            if attempt < 2: time.sleep(2)
    else:
        print(f"  ALL ATTEMPTS FAILED for {fname}")

print(f"\n=== Generated {len(results)} images ===")

# patch characters.js
js_path = r"d:\website\js\data\characters.js"
with open(js_path, 'r', encoding='utf-8') as f:
    content = f.read()

for idx, img_path in results:
    pat = r'("num":\s*' + str(idx+1) + r'\s*,[\s\S]*?)"images":\s*\[[^\]]*\]'
    new = rf'\1"images": [{{"url": "{img_path}"}}]'
    new_c, count = re.subn(pat, new, content, count=1)
    if count == 1:
        content = new_c
        print(f"  ✓ event {idx+1} patched")
    else:
        print(f"  ✗ event {idx+1}: not patched (count={count})")

with open(js_path, 'w', encoding='utf-8') as f:
    f.write(content)
print("\nDone.")
