"""生成 OfferFlow 的 Windows 图标（.ico / .png）。

设计：蓝色渐变圆角方块 + 白色 "O" 环（对应 OfferFlow 的 O），
在 16px 任务栏尺寸下依然清晰可辨。
"""

import io
import struct

import os
from PIL import Image, ImageDraw

W = 1024
TOP = (77, 118, 255)
BOT = (26, 60, 198)

out_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'build')
os.makedirs(out_dir, exist_ok=True)

# 1. 竖向渐变底
base = Image.new('RGB', (W, W))
d = ImageDraw.Draw(base)
for y in range(W):
    t = y / (W - 1)
    d.line([(0, y), (W, y)], fill=tuple(int(TOP[i] + (BOT[i] - TOP[i]) * t) for i in range(3)))

# 2. 圆角遮罩
mask = Image.new('L', (W, W), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, W - 1, W - 1], radius=228, fill=255)

icon = Image.new('RGBA', (W, W), (0, 0, 0, 0))
icon.paste(base, (0, 0), mask)

# 3. 白色 O 环
g = ImageDraw.Draw(icon)
INSET = 230
STROKE = 118
g.ellipse(
    [INSET, INSET, W - 1 - INSET, W - 1 - INSET],
    outline=(255, 255, 255, 255),
    width=STROKE,
)

# 4. 输出
icon.resize((512, 512), Image.LANCZOS).save(os.path.join(out_dir, 'icon.png'))
icon.save(
    os.path.join(out_dir, 'icon.ico'),
    sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
)

# 5. 顺带导出 16/32 预览，便于检查小尺寸可读性
for s in (16, 32, 48):
    icon.resize((s, s), Image.LANCZOS).save(os.path.join(out_dir, 'preview-%d.png' % s))


# 6. macOS 图标：Apple 的图标规范要求四周留白（内容区约占 80%），
#    Finder / Dock 自己会做圆角与阴影，所以这里不能画满画布。
MAC = 1024
PAD = 100
CONTENT = MAC - PAD * 2
mac = Image.new('RGBA', (MAC, MAC), (0, 0, 0, 0))
body = icon.resize((CONTENT, CONTENT), Image.LANCZOS)
mac.paste(body, (PAD, PAD), body)
mac.save(os.path.join(out_dir, 'icon-1024.png'))


def png_bytes(img):
    buf = io.BytesIO()
    img.save(buf, 'PNG')
    return buf.getvalue()


# .icns = 'icns' + 总长度 + 若干 (4 字节类型 + 长度 + PNG 数据) 块
# ic07 128 / ic08 256 / ic09 512 / ic10 1024(512@2x) / ic11 32 / ic12 64 / ic13 256 / ic14 512
chunks = b''
for tag, size in [
    ('ic11', 32), ('ic12', 64), ('ic07', 128),
    ('ic13', 256), ('ic08', 256),
    ('ic14', 512), ('ic09', 512), ('ic10', 1024),
]:
    data = png_bytes(mac.resize((size, size), Image.LANCZOS))
    chunks += tag.encode('ascii') + struct.pack('>I', len(data) + 8) + data

with open(os.path.join(out_dir, 'icon.icns'), 'wb') as f:
    f.write(b'icns' + struct.pack('>I', len(chunks) + 8) + chunks)

print('icon.ico / icon.png / icon.icns 已生成于 ' + out_dir)
