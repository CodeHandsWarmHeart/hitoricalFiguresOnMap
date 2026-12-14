"""
把 images/portraits 下所有图片按人物移入各自子文件夹
并同步更新 characters.js 里所有 images.url 路径

新结构：
  images/portraits/xiangyu/portrait.jpg        (原 xiangyu.jpg)
  images/portraits/xiangyu/event2_kuaiji.jpg   (原 xiangyu_event2_kuaiji.jpg)
  images/portraits/caocao/portrait.jpg          (原 caocao.jpg)
  ...
"""
import os, re, json, shutil

PROJECT = r"d:\website"
PORTRAITS = os.path.join(PROJECT, "images", "portraits")
PUBLIC = os.path.join(PROJECT, "public", "images", "portraits")
JS_PATH = os.path.join(PROJECT, "js", "data", "characters.js")

# 从 wire-local-images.mjs 里抄的 人名 → 旧文件名（肖像）
# 额外补充：项羽事件图（event2-5 是独立文件）
NAME_TO_PORTRAIT = {
  '项羽': 'xiangyu.jpg', '刘邦': 'liubang.jpg', '韩信': 'hanxin.jpg',
  '张良': 'zhangliang.jpg', '萧何': 'xiaohe.jpg', '范增': 'fanzeng.jpg',
  '曹操': 'caocao.jpg', '刘备': 'liubei.jpg', '孙权': 'sunquan.jpg',
  '诸葛亮': 'zhugeliang.jpg', '周瑜': 'zhouyu.jpg', '司马懿': 'simayi.jpg',
  '司马迁': 'simaqian.jpg', '张骞': 'zhangqian.jpg', '苏武': 'suwu.jpg',
  '霍去病': 'huoqubing.jpg', '班超': 'banchao.jpg',
  '杜甫': 'dufu.jpg', '韩愈': 'hanyu.jpg', '柳宗元': 'liuzongyuan.jpg',
  '范仲淹': 'fanzhongyan.jpg', '文天祥': 'wentianxiang.jpg',
  '王阳明': 'wangyangming.jpg', '张居正': 'zhangjuzheng.jpg',
  '戚继光': 'qijiguang.jpg', '徐霞客': 'xiake.jpg', '李贽': 'lizhi.jpg',
  '顾炎武': 'guyanwu.jpg', '王夫之': 'wangfuzhi.jpg', '郑成功': 'zhenggongcheng.jpg',
  '林则徐': 'linzexu.jpg', '曾国藩': 'zengguofan.jpg', '鲁迅': 'luxun.jpg',
  '胡适': 'hushi.jpg', '陈独秀': 'chenduxiu.jpg', '李大钊': 'lidazhao.jpg',
  '陶行知': 'taoxingzhi.jpg', '晏阳初': 'yanyangchu.jpg', '卢作孚': 'luozuofu.jpg',
  '张伯苓': 'zhangboling.jpg', '梅贻琦': 'meiyiqi.jpg', '竺可桢': 'zhukezhen.jpg',
}

def slug(name):
    """从肖像文件名推断 slug（去掉 .jpg）"""
    return os.path.splitext(name)[0]

# 构建 slug → 文件夹名 映射（从肖像文件名）
slug_to_folder = {slug(f): slug(f) for f in NAME_TO_PORTRAIT.values()}
# 项羽事件图也要归到 xiangyu 文件夹
slug_to_folder['xiangyu_event2_kuaiji'] = 'xiangyu'
slug_to_folder['xiangyu_event3_julu'] = 'xiangyu'
slug_to_folder['xiangyu_event4_pengcheng'] = 'xiangyu'
slug_to_folder['xiangyu_event5_gaixia'] = 'xiangyu'

# 扫描 portraits 下所有 jpg
all_files = [f for f in os.listdir(PORTRAITS)
             if f.lower().endswith('.jpg') and os.path.isfile(os.path.join(PORTRAITS, f))]

print(f"共 {len(all_files)} 张图片待迁移：\n")

# 每人的文件夹
renames = {}  # old_filename → (folder, new_filename)
for fname in all_files:
    base = slug(fname)
    if base in slug_to_folder:
        folder = slug_to_folder[base]
    else:
        # 没在映射里的：猜是不是 slug 开头，比如 xxx_event...
        # 默认：把整个 slug 当下级文件夹
        folder = base
    # 肖像 → portrait.jpg，事件图 → 保持原名（去掉 slug_ 前缀更干净，但保持原名更安全）
    if fname in NAME_TO_PORTRAIT.values():
        new_name = 'portrait.jpg'
    else:
        # 事件图：如果是 xiangyu_event2_xxx.jpg → event2_xxx.jpg
        m = re.match(r'^[a-z]+_(event\d+.+)$', fname)
        new_name = m.group(1) if m else fname
    renames[fname] = (folder, new_name)

# 打印迁移计划
for old, (folder, new) in sorted(renames.items()):
    print(f"  {old}  →  {folder}/{new}")

# 执行迁移（images/portraits 源目录）
print(f"\n迁移到 {PORTRAITS} ...")
for old, (folder, new) in renames.items():
    src = os.path.join(PORTRAITS, old)
    if not os.path.exists(src): continue
    dst_dir = os.path.join(PORTRAITS, folder)
    os.makedirs(dst_dir, exist_ok=True)
    dst = os.path.join(dst_dir, new)
    shutil.move(src, dst)
    print(f"  ✓ {folder}/{new}")

# 同步到 public/images/portraits（全量复制，简化处理）
print(f"\n同步到 {PUBLIC} ...")
if os.path.exists(PUBLIC):
    shutil.rmtree(PUBLIC)
os.makedirs(PUBLIC)
shutil.copytree(PORTRAITS, PUBLIC, dirs_exist_ok=True)
print("  ✓ public 目录同步完成")

# ===== 更新 characters.js 路径 =====
print(f"\n更新 {JS_PATH} 路径 ...")
with open(JS_PATH, 'r', encoding='utf-8') as f:
    content = f.read()

# 构建 old_url → new_url 映射
for old, (folder, new) in renames.items():
    old_url = f'images/portraits/{old}'
    new_url = f'images/portraits/{folder}/{new}'
    if old_url in content:
        content = content.replace(old_url, new_url)
        print(f"  ✓ {old_url} → {new_url}")

with open(JS_PATH, 'w', encoding='utf-8') as f:
    f.write(content)

print("\n=== 完成 ===")

# 最终检查
print("\n最终目录结构：")
for item in sorted(os.listdir(PORTRAITS)):
    p = os.path.join(PORTRAITS, item)
    if os.path.isdir(p):
        files = os.listdir(p)
        print(f"  📁 {item}/  ({len(files)} files)")
        for f in sorted(files):
            print(f"     - {f}")
    else:
        print(f"  📄 {item}")
