"""보너스 화면의 그림을 원본에서 잘라 앱에 넣을 크기로 만든다.

  python tools/art/art.py designsystem/src/main/res/drawable-nodpi

원본(webp)은 ChatGPT 로 그렸다. 초록 배경은 여기서 지운다.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
GRID = [["watch", "tv", "wheel", "ad"], ["bell", "gift", "ticket", None]]  # 마지막 칸의 왕관은 쓰지 않는다


def cut(image: Image.Image) -> Image.Image:
    """초록이 섞인 만큼 투명하게 하고, 가장자리에 밴 초록을 걷어 낸다."""
    c = np.asarray(image.convert("RGB")).astype(np.float32) / 255
    extra = c[..., 1] - np.maximum(c[..., 0], c[..., 2])
    a = 1 - np.clip((extra - 0.03) / 0.85, 0, 1)
    out = (c - (1 - a[..., None]) * np.array([0, 1, 0], np.float32)) / np.maximum(a[..., None], 1e-3)
    out[..., 1] = np.minimum(out[..., 1], np.maximum(out[..., 0], out[..., 2]))
    a[a < 0.04] = 0
    return Image.fromarray((np.clip(np.dstack([out, a]), 0, 1) * 255).astype(np.uint8))


def fit(image: Image.Image, size: int, margin: float = 0.02) -> Image.Image:
    """그림만 남겨 정사각형 가운데에 놓는다."""
    image = image.crop(image.getbbox())
    side = round(max(image.size) * (1 + margin * 2))
    square = Image.new("RGBA", (side, side))
    square.paste(image, ((side - image.width) // 2, (side - image.height) // 2))
    return square.resize((size, size), Image.LANCZOS)


def main(target: Path) -> None:
    sheet = cut(Image.open(HERE / "sheet.webp"))
    w, h = sheet.width // 4, sheet.height // 2
    for y, row in enumerate(GRID):
        for x, name in enumerate(row):
            if name is None:
                continue
            fit(sheet.crop((x * w, y * h, (x + 1) * w, (y + 1) * h)), 168).save(target / f"art_{name}.webp", quality=90, method=6)
    coins = cut(Image.open(HERE / "coins.webp"))
    coins = coins.crop(coins.getbbox())
    coins.resize((400, round(400 * coins.height / coins.width)), Image.LANCZOS).save(target / "art_coins.webp", quality=90, method=6)
    vip = Image.open(HERE / "vip.webp").convert("RGB")
    top = round(vip.height * 0.02)
    vip.crop((0, top, vip.width, top + round(vip.width * 0.56))).resize((1080, 605), Image.LANCZOS).save(target / "art_vip.webp", quality=82, method=6)

    mark = cut(Image.open(HERE / "mark.webp"))
    mark = mark.crop(mark.getbbox())
    mark.resize((round(168 * mark.width / mark.height), 168), Image.LANCZOS).save(target / "art_vip_mark.webp", quality=92, method=6)
    # 배너는 가로 3.2 대 세로 1. 왼쪽은 글자가 놓일 자리다.
    for name, top in (("banner_vip", 0.365), ("banner_new", 0.30)):
        banner = Image.open(HERE / f"{name}.webp").convert("RGB")
        y = round(banner.height * top)
        banner.crop((0, y, banner.width, y + round(banner.width / 3.2))).resize((1200, 375), Image.LANCZOS).save(target / f"art_{name}.webp", quality=84, method=6)

    roulette(target)


def roulette(target: Path) -> None:
    """룰렛의 테, 전구 두 벌, 가운데 단추, 바늘, 무대."""
    bezel = cut(Image.open(HERE / "bezel.webp"))
    bezel = bezel.crop(bezel.getbbox()).resize((880, 880), Image.LANCZOS)
    c = np.asarray(bezel).astype(np.float32)
    # 밝은 상아색 원 스물넷을 찾아 하나 걸러 나눈다. 테에는 꺼진 전구만 남기고, 켜진 전구는 따로 얹어 번갈아 밝힌다.
    y, x = np.mgrid[0:880, 0:880]
    turn = (np.degrees(np.arctan2(x - 439.5, 439.5 - y)) + 360 + 7.5) % 360
    index = (turn // 15).astype(int)
    far = np.hypot(x - 439.5, y - 439.5)
    lit = (c[..., 2] > 185) & (c[..., 1] > 215) & (far > 366) & (far < 412)
    off = c.copy()
    for half in (0, 1):
        layer = np.zeros_like(c)
        for i in range(half, 24, 2):
            spot = lit & (index == i)
            cy, cx = np.median(y[spot]), np.median(x[spot])
            near = np.hypot(x - cx, y - cy)
            soft = np.clip((19 - near) / 4, 0, 1)
            layer[..., :3] += c[..., :3] * (soft > 0)[..., None]
            layer[..., 3] += soft * 255
            dim = c[..., :3] * np.array([0.42, 0.33, 0.25], np.float32)
            off[..., :3] = off[..., :3] * (1 - soft[..., None]) + dim * soft[..., None]
        Image.fromarray(np.clip(layer, 0, 255).astype(np.uint8)).save(target / f"art_bulbs_{'ab'[half]}.webp", quality=88, method=6)
    Image.fromarray(np.clip(off, 0, 255).astype(np.uint8)).save(target / "art_bezel.webp", quality=88, method=6)
    parts = cut(Image.open(HERE / "hub.webp"))
    half = parts.width // 2
    fit(parts.crop((0, 0, half, parts.height)), 300, 0).save(target / "art_hub.webp", quality=90, method=6)
    pointer = parts.crop((half, 0, parts.width, parts.height))
    pointer = pointer.crop(pointer.getbbox())
    pointer.resize((130, round(130 * pointer.height / pointer.width)), Image.LANCZOS).save(target / "art_pointer.webp", quality=90, method=6)
    stage = Image.open(HERE / "stage.webp").convert("RGB")
    stage.resize((960, 1440), Image.LANCZOS).save(target / "art_stage.webp", quality=80, method=6)


main(Path(sys.argv[1]))
