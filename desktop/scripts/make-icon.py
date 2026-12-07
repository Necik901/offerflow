"""生成 OfferFlow 的 Windows 图标（.ico / .png）。

设计：蓝色渐变圆角方块 + 白色 "O" 环（对应 OfferFlow 的 O），
在 16px 任务栏尺寸下依然清晰可辨。
"""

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

print('icon.ico / icon.png 已生成于 ' + out_dir)
