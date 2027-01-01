"""The ilog icon family as exact vectors on a 24 x 24 grid, redrawn from ChatGPT's sheets.

Every icon is a list of layers. A layer is (part, kind, path, own stroke width if it needs one):
  part  "line" = the resting picture, "fill" = the selected picture, "mark" = the play triangle, tinted on its own
  kind  "s" = stroke, "f" = fill, "e" = fill with holes (even-odd)
python icons.py svg     -> preview.html (large, 24 px, bar mock-ups)
python icons.py android <res/drawable folder> -> the vector drawables of the Android app
"""
import sys
from pathlib import Path

W = 1.8  # one stroke for the whole family


def tri(cx, cy, s=1.0):
    """The play triangle of the app mark: always the same proportions, corners rounded by the stroke around it."""
    w, h = 1.62 * s, 1.95 * s
    n = lambda v: f"{v:.2f}".rstrip("0").rstrip(".")
    return f"M{n(cx - w * 0.78)} {n(cy - h)}L{n(cx + w * 1.22)} {n(cy)}L{n(cx - w * 0.78)} {n(cy + h)}Z"


def circle(x, y, r):
    return f"M{x - r} {y}a{r} {r} 0 1 0 {2 * r} 0a{r} {r} 0 1 0 {-2 * r} 0Z"


STAR = "M12 2.6Q14.9 9.1 21.4 12Q14.9 14.9 12 21.4Q9.1 14.9 2.6 12Q9.1 9.1 12 2.6Z"
PICK = "M9.6 3H14.4A2.4 2.4 0 0 1 16.8 5.4V18.6A2.4 2.4 0 0 1 14.4 21H9.6A2.4 2.4 0 0 1 7.2 18.6V5.4A2.4 2.4 0 0 1 9.6 3Z"
FAN = "M7.2 6L4.1 6.9A1.7 1.7 0 0 0 2.9 9L5.4 17.9A1.7 1.7 0 0 0 7.2 19.1M16.8 6L19.9 6.9A1.7 1.7 0 0 1 21.1 9L18.6 17.9A1.7 1.7 0 0 1 16.8 19.1"
CARD = "M5 8H15.8A2.4 2.4 0 0 1 18.2 10.4V17.8A2.4 2.4 0 0 1 15.8 20.2H5A2.4 2.4 0 0 1 2.6 17.8V10.4A2.4 2.4 0 0 1 5 8Z"
BACK = "M6.4 4.4H18.2A3.2 3.2 0 0 1 21.4 7.6V16.2"
WALLS = "M5 9.6V18.6A2 2 0 0 0 7 20.6H17A2 2 0 0 0 19 18.6V9.6"
ROOF = "M2.8 11.3L12 3.4L21.2 11.3"
LID = "M4.2 7.7H19.8A1.2 1.2 0 0 1 21 8.9V10.7A1.2 1.2 0 0 1 19.8 11.9H4.2A1.2 1.2 0 0 1 3 10.7V8.9A1.2 1.2 0 0 1 4.2 7.7Z"
BOX = "M4.8 11.9V18.8A2 2 0 0 0 6.8 20.8H17.2A2 2 0 0 0 19.2 18.8V11.9"
BOW = "M12 7.7C11.2 4.7 9.6 2.9 7.7 2.9A2.4 2.4 0 0 0 7.7 7.7M12 7.7C12.8 4.7 14.4 2.9 16.3 2.9A2.4 2.4 0 0 1 16.3 7.7"
BODY = "M10.2 13.5H13.8A6.6 6.6 0 0 1 20.4 20.1A1 1 0 0 1 19.4 21.1H4.6A1 1 0 0 1 3.6 20.1A6.6 6.6 0 0 1 10.2 13.5Z"
HEART = "M12 20.6C7 17.2 2.6 13.4 2.6 8.9A5 5 0 0 1 12 6.6A5 5 0 0 1 21.4 8.9C21.4 13.4 17 17.2 12 20.6Z"
SPEAKER = "M4.5 8.7H6.9L11.3 4.7A.9 .9 0 0 1 12.8 5.4V18.6A.9 .9 0 0 1 11.3 19.3L6.9 15.3H4.5A1.7 1.7 0 0 1 2.8 13.6V10.4A1.7 1.7 0 0 1 4.5 8.7Z"
TEN = "M8.8 11.2L10.2 10.2V15.9M14.2 10.2A1.7 1.7 0 0 1 15.9 11.9V14.2A1.7 1.7 0 0 1 12.5 14.2V11.9A1.7 1.7 0 0 1 14.2 10.2Z"

ICONS = {
    "sparkles": [("line", "s", STAR), ("fill", "fs", STAR), ("mark", "fs", tri(12, 12))],
    "picks": [("line", "s", PICK), ("line", "s", FAN), ("fill", "fs", PICK), ("fill", "s", FAN), ("mark", "fs", tri(12, 12))],
    "play_box": [("line", "s", CARD), ("line", "s", BACK), ("fill", "fs", CARD), ("fill", "s", BACK), ("mark", "fs", tri(10.4, 14.1))],
    "home": [("line", "s", WALLS), ("line", "s", ROOF), ("fill", "fs", "M5 9.6L12 3.6L19 9.6V18.6A2 2 0 0 1 17 20.6H7A2 2 0 0 1 5 18.6Z"), ("fill", "s", ROOF), ("mark", "fs", tri(12, 14.6))],
    "gift": [("line", "s", LID), ("line", "s", BOX), ("line", "s", BOW),
             ("fill", "f", "M4.2 6.8H19.8A2.1 2.1 0 0 1 21.9 8.9V10.1A1.1 1.1 0 0 1 20.8 11.2H3.2A1.1 1.1 0 0 1 2.1 10.1V8.9A2.1 2.1 0 0 1 4.2 6.8Z"),
             ("fill", "f", "M3.9 12.8H20.1V18.8A2.9 2.9 0 0 1 17.2 21.7H6.8A2.9 2.9 0 0 1 3.9 18.8Z"), ("fill", "s", BOW), ("mark", "fs", tri(12, 17.1, 0.9))],
    "person": [("line", "s", circle(12, 7.1, 4.2)), ("line", "s", BODY), ("fill", "fs", circle(12, 7.1, 4.2)), ("fill", "fs", BODY), ("mark", "fs", tri(12, 17.4, 0.78))],
    "heart": [("line", "s", HEART), ("fill", "fs", HEART)],
    "comment": [("line", "s", "M5.6 3.4H18.4A3 3 0 0 1 21.4 6.4V14.1A3 3 0 0 1 18.4 17.1H11.4L6.6 21V17.1H5.6A3 3 0 0 1 2.6 14.1V6.4A3 3 0 0 1 5.6 3.4Z"), ("mark", "fs", tri(12, 10.25, 0.92))],
    "share": [("line", "s", "M13.4 4.2L21.2 11L13.4 17.8V13.9C8.4 13.9 5 15.6 2.8 19.6C3 12.8 7 8.4 13.4 8.1Z")],
    "search": [("line", "s", circle(10.5, 10.5, 7.5)), ("line", "s", "M16 16L21.2 21.2")],
    "tune": [("line", "s", "M2.9 5.6H21.1M2.9 12H21.1M2.9 18.4H21.1"), ("line", "f", circle(16, 5.6, 2.6)), ("line", "f", circle(7.8, 12, 2.6)), ("line", "f", circle(13.2, 18.4, 2.6))],
    "stack": [("line", "s", "M6.4 3H17.6M4.8 6.7H19.2"), ("line", "s", "M5 10.4H19A2.2 2.2 0 0 1 21.2 12.6V18.8A2.2 2.2 0 0 1 19 21H5A2.2 2.2 0 0 1 2.8 18.8V12.6A2.2 2.2 0 0 1 5 10.4Z"), ("mark", "fs", tri(12, 15.7, 0.85))],
    "info": [("line", "s", circle(12, 12, 9.3)), ("line", "s", "M12 11.2V16.6"), ("line", "f", circle(12, 7.7, 1.2))],
    "download": [("line", "s", "M12 3.4V14.6M7.4 10.4L12 15L16.6 10.4M3.6 16.4V18.2A2.4 2.4 0 0 0 6 20.6H18A2.4 2.4 0 0 0 20.4 18.2V16.4")],
    "expand": [("line", "s", "M14.6 3.4H20.6V9.4M20.3 3.7L13.8 10.2M9.4 20.6H3.4V14.6M3.7 20.3L10.2 13.8")],
    "collapse": [("line", "s", "M20 10H14V4M14.3 9.7L20.8 3.2M4 14H10V20M9.7 14.3L3.2 20.8")],
    "back_10": [("line", "s", "M11.6 4.5A8.4 8.4 0 1 1 4.4 9.4"), ("line", "f", "M12.3 1.4V7.6A.6 .6 0 0 1 11.4 8.1L6.9 5A.6 .6 0 0 1 6.9 4L11.4 .9A.6 .6 0 0 1 12.3 1.4Z"), ("line", "s", TEN, 1.5)],
    "forward_10": [("line", "s", "M12.4 4.5A8.4 8.4 0 1 0 19.6 9.4"), ("line", "f", "M11.7 1.4V7.6A.6 .6 0 0 0 12.6 8.1L17.1 5A.6 .6 0 0 0 17.1 4L12.6 .9A.6 .6 0 0 0 11.7 1.4Z"), ("line", "s", TEN, 1.5)],
    "volume_on": [("line", "s", SPEAKER), ("line", "s", "M16.2 9A4.4 4.4 0 0 1 16.2 15M18.9 6.1A8.6 8.6 0 0 1 18.9 17.9")],
    "volume_off": [("line", "s", SPEAKER), ("line", "s", "M16.7 9.7L21.3 14.3M21.3 9.7L16.7 14.3")],
    "film": [("line", "s", "M4.8 4H19.2A2.2 2.2 0 0 1 21.4 6.2V17.8A2.2 2.2 0 0 1 19.2 20H4.8A2.2 2.2 0 0 1 2.6 17.8V6.2A2.2 2.2 0 0 1 4.8 4Z"), ("line", "s", "M7.1 4V20M16.9 4V20M2.6 9.3H7.1M2.6 14.7H7.1M16.9 9.3H21.4M16.9 14.7H21.4", 1.5), ("mark", "fs", tri(12, 12, 0.85))],
    "portrait": [("line", "s", "M8.2 2.6H15.8A2.6 2.6 0 0 1 18.4 5.2V18.8A2.6 2.6 0 0 1 15.8 21.4H8.2A2.6 2.6 0 0 1 5.6 18.8V5.2A2.6 2.6 0 0 1 8.2 2.6Z"), ("mark", "fs", tri(12, 12))],
    "clock": [("line", "s", circle(12, 12, 9.3)), ("line", "s", "M12 6.7V12.2L15.7 14.4")],
    "people": [("line", "s", circle(9, 7.6, 3.8)), ("line", "s", "M8.2 14.1H9.8A6 6 0 0 1 15.8 20.1A.9 .9 0 0 1 14.9 21H3.1A.9 .9 0 0 1 2.2 20.1A6 6 0 0 1 8.2 14.1Z"), ("line", "s", "M15.4 4A3.8 3.8 0 0 1 15.4 11.2M18 14.5A6 6 0 0 1 21.8 20.1A.9 .9 0 0 1 20.9 21H19.4")],
    "chart": [("line", "fs", "M3.6 14.6H6.4V20.4H3.6Z", 1.0), ("line", "fs", "M10.6 9.4H13.4V20.4H10.6Z", 1.0), ("mark", "fs", "M17.6 3.6H20.4V20.4H17.6Z")],
    "bell": [("line", "s", "M12 3A6.3 6.3 0 0 0 5.7 9.3C5.7 13.6 4.6 15.2 3.6 16.4A.8 .8 0 0 0 4.2 17.7H19.8A.8 .8 0 0 0 20.4 16.4C19.4 15.2 18.3 13.6 18.3 9.3A6.3 6.3 0 0 0 12 3Z"), ("line", "s", "M9.7 20.9A2.6 2.6 0 0 0 14.3 20.9")],
    "studio": [("line", "s", "M4.8 5.6H13.4A2.2 2.2 0 0 1 15.6 7.8V16.2A2.2 2.2 0 0 1 13.4 18.4H4.8A2.2 2.2 0 0 1 2.6 16.2V7.8A2.2 2.2 0 0 1 4.8 5.6Z"), ("line", "s", "M15.6 10.6L20.2 7.5A.8 .8 0 0 1 21.4 8.2V15.8A.8 .8 0 0 1 20.2 16.5L15.6 13.4"), ("mark", "fs", tri(9.1, 12, 0.9))],
    "credit": [("line", "s", circle(12, 12, 9.3)), ("fill", "fs", circle(12, 12, 9.3)), ("mark", "fs", tri(12, 12, 1.45))],
    "plus": [("line", "s", "M12 5.2V18.8M5.2 12H18.8", 2.1)],
    "minus": [("line", "s", "M5.2 12H18.8", 2.1)],
    "play": [("line", "s", "M6.8 4.5L19.4 12L6.8 19.5Z"), ("fill", "fs", "M6.8 4.7L19.2 12L6.8 19.3Z", 2.4)],
}

MARK_W = 1.0


def svg(name, part_colors, size=24):
    out = []
    for part, kind, d, *own in ICONS[name]:
        c = part_colors.get(part)
        if not c:
            continue
        w = own[0] if own else MARK_W if part == "mark" else W
        f = c if "f" in kind or "e" in kind else "none"
        s = f'stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"' if "s" in kind else ""
        rule = ' fill-rule="evenodd"' if "e" in kind else ""
        out.append(f'<path d="{d}" fill="{f}"{rule} {s}/>')
    return f'<svg width="{size}" height="{size}" viewBox="0 0 24 24">{"".join(out)}</svg>'


def preview():
    tabs = [("picks", "추천"), ("play_box", "바로보기"), ("home", "홈"), ("gift", "보너스"), ("person", "프로필")]

    def bar(style, on):
        cells = ""
        for i, (n, label) in enumerate(tabs):
            sel = i == on
            if not sel:
                ic = svg(n, {"line": "#B9B9C4", "mark": "#B9B9C4"})
            elif style == "red":
                ic = svg(n, {"fill": "#fff", "mark": "#D9121B"})
            else:
                ic = svg(n, {"fill": "#fff", "mark": "#E0121B"})
            cells += f'<div class="c {"on" if sel else ""}"><div class="p">{ic}</div><span>{label}</span></div>'
        return f'<div class="bar {style}">{cells}</div>'

    big = "".join(f'<div>{svg(n, {"line": "#111", "mark": "#E0121B"}, 118)}</div>' for n in ICONS)
    small = "".join(svg(n, {"line": "#F4F4F7", "mark": "#F4F4F7"}, 22) for n in ICONS)
    html = f"""<meta charset=utf8><style>body{{margin:0;background:#fff;font-family:'Malgun Gothic'}} .big{{display:flex;flex-wrap:wrap;gap:14px;padding:16px}} .dark{{background:#0B0B10;padding:16px;display:flex;gap:26px;align-items:center}}
    .phone{{width:412px;padding-top:70px;background:linear-gradient(#5a6a66,#0B0B10 80%);margin:14px;display:inline-block}}
    .bar{{height:64px;padding-bottom:22px;background:#0F0F15;border-top:1px solid #ffffff14;display:flex}} .c{{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#B9B9C4;font-size:11px;font-weight:600}}
    .p{{width:60px;height:32px;border-radius:16px;display:flex;align-items:center;justify-content:center}} .on{{color:#fff;font-weight:700}}
    .veil .on .p{{background:#ffffff1f}} .red .on .p{{background:linear-gradient(135deg,#F0303A,#C70D16)}}</style>
    <div class=big>{big}</div><div class=dark>{small}</div><div>{''.join(f'<div class=phone>{bar(s, i)}</div>' for s in ('red', 'veil') for i in (2, 0, 3))}</div>"""
    Path("preview.html").write_text(html, encoding="utf8")


def android(res):
    for name, layers in ICONS.items():
        parts = {layer[0] for layer in layers}
        for part in parts:
            body = ""
            for p, kind, d, *own in layers:
                if p != part:
                    continue
                w = own[0] if own else MARK_W if part == "mark" else W
                a = [f'android:pathData="{d}"']
                if "f" in kind or "e" in kind:
                    a.append('android:fillColor="#FFFFFFFF"')
                if "e" in kind:
                    a.append('android:fillType="evenOdd"')
                if "s" in kind:
                    a += ['android:strokeColor="#FFFFFFFF"', f'android:strokeWidth="{w}"', 'android:strokeLineCap="round"', 'android:strokeLineJoin="round"']
                body += "    <path\n        " + "\n        ".join(a) + " />\n"
            suffix = {"line": "", "fill": "_fill", "mark": "_mark"}[part]
            Path(res, f"ic_{name}{suffix}.xml").write_text(
                '<vector xmlns:android="http://schemas.android.com/apk/res/android"\n    android:width="24dp"\n    android:height="24dp"\n'
                '    android:viewportWidth="24"\n    android:viewportHeight="24">\n' + body + "</vector>\n", encoding="utf8", newline="\n")
        print(name, sorted(parts))


if __name__ == "__main__":
    if sys.argv[1] == "svg":
        preview()
    else:
        android(sys.argv[2])
