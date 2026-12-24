# 카드 글꼴(noto-sans-kr-korean)에 없는 기호(○ ※ → 「」 % 전각 등)만 모아 작은 보조 글꼴을 만든다.
#   python scripts/build-symbol-fonts.py      (fonttools·brotli 필요)
# 원본: node_modules/@fontsource/noto-sans-kr (SIL OFL). 결과: public/fonts/noto-sans-kr-korean-symbols-<굵기>-normal.woff2
import glob, io, sys
from fontTools.ttLib import TTFont
from fontTools import subset, merge
sys.stdout.reconfigure(encoding="utf-8")
WANT = set("○●◎◯△▲▽▼□■◇◆☆★→←↔⇒⇔※①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮≤≥≠≒∞∴∼㎡㎥㎝㎜㎏㎞㏊℃％～＋－＝／（），．：；！？＆「」『』〈〉《》〔〕【】₩￦†‡ⅠⅡⅢⅣⅤ✓✔甲乙丙丁")
for weight in (400, 700, 900):
    base = TTFont(f"public/fonts/noto-sans-kr-korean-{weight}-normal.woff2").getBestCmap()
    left, parts = {c for c in WANT if ord(c) not in base}, []
    for path in sorted(glob.glob(f"node_modules/@fontsource/noto-sans-kr/files/noto-sans-kr-*-{weight}-normal.woff2")):
        font = TTFont(path); hit = {c for c in left if ord(c) in font.getBestCmap()}
        if not hit: continue
        o = subset.Options(); o.layout_features = []; o.hinting = False; o.notdef_outline = True
        s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in hit]); s.subset(font)
        font.flavor = None; buf = io.BytesIO(); font.save(buf); buf.seek(0); parts.append(buf); left -= hit
    out = merge.Merger().merge(parts); out.flavor = "woff2"
    name = f"public/fonts/noto-sans-kr-korean-symbols-{weight}-normal.woff2"; out.save(name)
    print(name, len(out.getBestCmap()), "자 · 원본에도 없음:", "".join(sorted(left)))
