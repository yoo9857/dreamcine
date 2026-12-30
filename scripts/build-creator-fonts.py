"""크리에이터 지원 화면 글꼴을 세 묶음으로 나눈다. 브라우저는 화면에 나온 글자가 든 묶음만 받는다.

  core    지원 화면 문구에 실제로 쓰는 글자. 첫 화면에서 바로 받는다.
  common  KS X 1001 한글 2,350자 가운데 나머지. 지원자가 글을 쓸 때 받는다.
  rest    그 밖의 글자. 드문 이름처럼 필요할 때만 받는다.

사용: python scripts/build-creator-fonts.py <Pretendard woff2 폴더>   (pip install fonttools brotli)
      pnpm exec prettier --write apps/web/src/components/creator/creator-fonts.css
화면 문구를 바꾼 뒤 다시 돌리면 core 가 새 문구에 맞는다. 돌리지 않아도 common 에서 받아 글자는 바르게 나온다.
"""
import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

WEB = Path(__file__).resolve().parent.parent / 'apps' / 'web'
OUT = WEB / 'public' / 'fonts'
CSS = WEB / 'src' / 'components' / 'creator' / 'creator-fonts.css'
COPY = [
    WEB / 'src/components/creator/CreatorApplicationExperience.tsx',
    WEB / 'src/content/creator-survey.ts',
]
FAMILY = 'Creator Sans'
WEIGHTS = {'Medium': (500, ('rest', 'common', 'core')), 'ExtraBold': (800, ('common', 'core'))}


def ks_hangul() -> set[int]:
    return {
        ord(bytes([lead, trail]).decode('euc-kr'))
        for lead in range(0xB0, 0xC9)
        for trail in range(0xA1, 0xFF)
    }


def css_range(points: set[int]) -> str:
    runs: list[list[int]] = []
    for point in sorted(points):
        if runs and point == runs[-1][1] + 1:
            runs[-1][1] = point
        else:
            runs.append([point, point])
    return ', '.join(f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in runs)


def write_subset(source: Path, points: set[int], target: Path) -> None:
    options = subset.Options(flavor='woff2', layout_features=['*'], name_IDs=[0, 5, 13, 14])
    font = subset.load_font(source, options)
    tool = subset.Subsetter(options)
    tool.populate(unicodes=points)
    tool.subset(font)
    # OFL 의 예약 이름 규칙: 고친 글꼴은 원래 이름을 쓰지 않는다. 저작권과 라이선스 문구는 남긴다.
    for name_id, text in ((1, FAMILY), (2, 'Regular'), (4, FAMILY), (6, FAMILY.replace(' ', ''))):
        font['name'].setName(text, name_id, 3, 1, 0x409)
    subset.save_font(font, target, options)


def main() -> None:
    source_dir = Path(sys.argv[1])
    copy = ''.join(path.read_text(encoding='utf8') for path in COPY)
    core = {ord(char) for char in copy if not re.match(r'\s', char)} | set(range(0x20, 0x7F)) | {0xA0}
    faces = ['/* scripts/build-creator-fonts.py 가 만든 파일이다. 직접 고치지 않는다. */']
    for name, (weight, parts) in WEIGHTS.items():
        source = source_dir / f'Pretendard-{name}.woff2'
        has = set(TTFont(source).getBestCmap())
        groups = {'core': core & has, 'common': (ks_hangul() - core) & has}
        groups['rest'] = has - groups['core'] - groups['common']
        for order, part in enumerate(parts):
            target = OUT / f'creator-{name.lower()}-{part}.woff2'
            write_subset(source, groups[part], target)
            print(f'{target.name}: {len(groups[part])} chars, {target.stat().st_size / 1024:.0f} KB')
            # 범위가 겹치면 나중에 적은 묶음이 이긴다. 그래서 맨 앞 묶음은 넓게 적어 CSS 를 줄인다.
            covers = groups[part] if order else has
            faces.append(
                f"@font-face {{ font-family: '{FAMILY}'; src: url('/fonts/{target.name}') format('woff2'); "
                f'font-weight: {weight}; font-display: swap; unicode-range: {css_range(covers)}; }}'
            )
    CSS.write_text('\n'.join(faces) + '\n', encoding='utf8', newline='\n')


main()
