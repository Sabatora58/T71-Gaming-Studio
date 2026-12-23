"""アプリのアイコンを生成する(assets/icon.svg, icon.ico, icon-256.png, icon-512.png)。

デザイン: 黒地の角丸四角に、図形だけで組んだ「T71」の文字と、イコライザーのカーブを表す赤い線。
Qudelix のロゴや公式アプリの画像は使っていない(文字は書体ではなく長方形と多角形で描いている)。
使い方: python tools/make-icon.py [--preview]      ※ Pillow が必要
"""
import os
import sys
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets")
BG, EDGE, FG, ACCENT = "#121212", "#2B2B2B", "#FFFFFF", "#CF2C25"
SIZE = 1024

# 「T71」: 太さ 96 の線で組む。原点は文字の左上
OX, OY, H, W = 150, 232, 370, 96
GLYPHS = [
    [(0, 0), (240, 0), (240, W), (0, W)],                                  # T の横棒
    [(72, 0), (72 + W, 0), (72 + W, H), (72, H)],                          # T の縦棒
    [(290, 0), (530, 0), (530, W), (290, W)],                              # 7 の横棒
    [(430, W), (530, W), (418, H), (318, H)],                              # 7 の斜め線
    [(628, 0), (628 + W, 0), (628 + W, H), (628, H)],                      # 1 の縦棒
    [(566, 70), (628, 0), (628, 104), (566, 170)],                         # 1 のはね
]
# イコライザーのカーブ(低域を下げ、中高域に山を作る形)。0..1 の位置 → 高さ(0 が最も高い)
CURVE = [(0.00, 1.0), (0.16, 1.0), (0.30, 0.72), (0.44, 0.62), (0.56, 0.42), (0.68, 0.0), (0.80, 0.34), (0.90, 0.56), (1.00, 0.58)]
CX0, CX1, CY0, CH, CW = 172, 852, 652, 150, 46


def curve_points(n=120):
    """折れ線の制御点を Catmull-Rom でなめらかにつなぐ。"""
    pts = [(CX0 + (CX1 - CX0) * x, CY0 + CH * y) for x, y in CURVE]
    ext = [pts[0]] + pts + [pts[-1]]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        steps = max(2, n // (len(pts) - 1))
        for k in range(steps):
            t = k / steps
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in (0, 1)))
    out.append(pts[-1])
    return out


def draw(size, simple=False):
    """size ピクセルのアイコン。simple=True は 16〜32px 用(カーブを太い下線に置き換える)。"""
    ss = 4 if size < 512 else 2
    n = size * ss
    k = n / SIZE
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, n - 1, n - 1], radius=int(196 * k), fill=BG, outline=EDGE, width=max(1, int(10 * k)))
    oy = OY + (40 if simple else 0)
    scale = 1.0
    for poly in GLYPHS:
        d.polygon([((OX + x * scale) * k, (oy + y * scale) * k) for x, y in poly], fill=FG)
    if simple:
        d.rounded_rectangle([OX * k, 730 * k, (OX + 724) * k, 820 * k], radius=int(30 * k), fill=ACCENT)
    else:
        # 円を細かく並べて描く(太い折れ線は継ぎ目が荒れるため)
        r = CW * k / 2
        for x, y in curve_points(900):
            d.ellipse([x * k - r, y * k - r, x * k + r, y * k + r], fill=ACCENT)
    return img.resize((size, size), Image.LANCZOS)


def svg():
    polys = "".join('<polygon points="{}"/>'.format(" ".join(f"{OX + x},{OY + y}" for x, y in p)) for p in GLYPHS)
    path = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in curve_points(60))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}" role="img" aria-label="T71 Gaming Studio">'
            f'<rect x="5" y="5" width="{SIZE - 10}" height="{SIZE - 10}" rx="196" fill="{BG}" stroke="{EDGE}" stroke-width="10"/>'
            f'<g fill="{FG}">{polys}</g>'
            f'<path d="{path}" fill="none" stroke="{ACCENT}" stroke-width="{CW}" stroke-linecap="round" stroke-linejoin="round"/></svg>\n')


def main():
    os.makedirs(OUT, exist_ok=True)
    open(os.path.join(OUT, "icon.svg"), "w", encoding="utf-8", newline="\n").write(svg())
    for size in (256, 512):
        draw(size).save(os.path.join(OUT, f"icon-{size}.png"))
    sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]
    frames = [draw(s, simple=s <= 32) for s in sizes]
    frames[-1].save(os.path.join(OUT, "icon.ico"), format="ICO", append_images=frames[:-1], sizes=[(s, s) for s in sizes])
    if '--preview' not in sys.argv:
        print('written:', ', '.join(sorted(os.listdir(OUT))))
        return
    # 確認用: 各サイズを並べた見本(--preview を付けたときだけ)
    sheet = Image.new("RGBA", (16 + sum(s + 16 for s in sizes), 288), "#3a3f45")
    x = 16
    for s, f in zip(sizes, frames):
        sheet.paste(f, (x, 16), f)
        x += s + 16
    sheet.save(os.path.join(OUT, "_preview.png"))
    print("written:", ", ".join(sorted(os.listdir(OUT))))


main()
