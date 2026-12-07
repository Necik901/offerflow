#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""生成 Android 图标与启动图（品牌蓝 + 白色 O 环，与桌面版图标同源）。

用法：在 mobile 目录执行  python scripts/make-icons.py
依赖：Pillow
"""

import os
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
MOBILE = os.path.dirname(HERE)
RES = os.path.join(MOBILE, "android", "app", "src", "main", "res")
SRC_ICON = os.path.join(MOBILE, "..", "desktop", "build", "icon.png")

BRAND = (43, 87, 240)        # #2B57F0
BRAND_DARK = (30, 63, 191)   # #1E3FBF

DENSITIES = {
    "mdpi": 1.0,
    "hdpi": 1.5,
    "xhdpi": 2.0,
    "xxhdpi": 3.0,
    "xxxhdpi": 4.0,
}


def ring_layer(size, diameter_ratio=0.549, stroke_ratio=0.115, color=(255, 255, 255, 255)):
    """透明画布 + 居中白色圆环，用于 adaptive icon 前景。"""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = size * diameter_ratio / 2.0
    w = max(2, int(round(size * stroke_ratio)))
    cx = cy = size / 2.0
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=color, width=w)
    return img


def gradient_square(size):
    """蓝渐变圆角方块，作为 legacy 图标的底。"""
    from PIL import Image as I

    small = I.new("RGB", (size, size))
    d = ImageDraw.Draw(small)
    for y in range(size):
        t = y / max(1, size - 1)
        c = tuple(int(BRAND[i] + (BRAND_DARK[i] - BRAND[i]) * t) for i in range(3))
        d.line([(0, y), (size, y)], fill=c)
    mask = Image.new("L", (size, size), 0)
    md = ImageDraw.Draw(mask)
    radius = int(size * 0.22)
    md.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    out = I.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(small, (0, 0), mask)
    return out


def legacy_icon(size):
    base = gradient_square(size)
    ring = ring_layer(size)
    base.alpha_composite(ring)
    return base


def round_icon(size):
    base = gradient_square(size * 2).resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, size - 1, size - 1], fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(base, (0, 0), mask)
    ring = ring_layer(size)
    out.alpha_composite(ring)
    return out


IOS = os.path.join(MOBILE, "ios", "App", "App", "Assets.xcassets")


def ios_icon(size=1024):
    """iOS 图标：不能带 alpha，且要铺满画布（系统自己切圆角）。"""
    canvas = Image.new("RGB", (size, size), (0, 0, 0))
    d = ImageDraw.Draw(canvas)
    for y in range(size):
        t = y / max(1, size - 1)
        c = tuple(int(BRAND[i] + (BRAND_DARK[i] - BRAND[i]) * t) for i in range(3))
        d.line([(0, y), (size, y)], fill=c)
    ring = ring_layer(size, diameter_ratio=0.549, stroke_ratio=0.115)
    canvas.paste(ring, (0, 0), ring)
    return canvas


def ios_splash(w=2732, h=2732):
    canvas = Image.new("RGB", (w, h), (255, 255, 255))
    s = int(min(w, h) * 0.20)
    icon = legacy_icon(s)
    canvas.paste(icon, ((w - s) // 2, (h - s) // 2), icon)
    return canvas


def write(img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path)
    print("  %-52s %s" % (os.path.relpath(path, MOBILE), img.size))


def main():
    if not os.path.exists(SRC_ICON):
        print("缺少桌面版图标：%s" % SRC_ICON)
        return 1

    print("生成 launcher 图标：")
    for name, scale in DENSITIES.items():
        d = os.path.join(RES, "mipmap-" + name)
        s = int(round(48 * scale))
        write(legacy_icon(s), os.path.join(d, "ic_launcher.png"))
        write(round_icon(s), os.path.join(d, "ic_launcher_round.png"))
        fs = int(round(108 * scale))
        write(ring_layer(fs, diameter_ratio=0.50, stroke_ratio=0.10), os.path.join(d, "ic_launcher_foreground.png"))

    print("生成启动图：")
    splash_dirs = [
        "drawable",
        "drawable-port-mdpi", "drawable-port-hdpi", "drawable-port-xhdpi",
        "drawable-port-xxhdpi", "drawable-port-xxxhdpi",
        "drawable-land-mdpi", "drawable-land-hdpi", "drawable-land-xhdpi",
        "drawable-land-xxhdpi", "drawable-land-xxxhdpi",
    ]
    for dname in splash_dirs:
        p = os.path.join(RES, dname, "splash.png")
        w, h = (Image.open(p).size if os.path.exists(p) else (480, 320))
        canvas = Image.new("RGB", (w, h), (255, 255, 255))
        s = int(min(w, h) * 0.26)
        icon = legacy_icon(s)
        canvas.paste(icon, ((w - s) // 2, (h - s) // 2), icon)
        write(canvas, p)

    # adaptive icon 背景色改为品牌蓝
    bg = os.path.join(RES, "values", "ic_launcher_background.xml")
    with open(bg, "w", encoding="utf-8") as f:
        f.write(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            "<resources>\n"
            '    <color name="ic_launcher_background">#2B57F0</color>\n'
            "</resources>\n"
        )
    print("  values/ic_launcher_background.xml -> #2B57F0")

    if os.path.isdir(IOS):
        print("生成 iOS 资源：")
        write(ios_icon(), os.path.join(IOS, "AppIcon.appiconset", "AppIcon-512@2x.png"))
        for name in ("splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"):
            write(ios_splash(), os.path.join(IOS, "Splash.imageset", name))

    return 0


if __name__ == "__main__":
    sys.exit(main())
