"""Turn recognised words into subtitle cues that a person can read.

Times are integer milliseconds. No third-party imports, so this file can be tested anywhere.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, replace

# Languages written without spaces: words are joined as they are.
NO_SPACE = {"ja", "zh", "yue", "th", "lo", "my", "km"}

SENTENCE_END = "。.!?！？…"
SOFT_BREAK = "、,，;；:："

PAUSE_MS = 600          # a silence this long starts a new cue
BREATH_MS = 200
LONG_PAUSE_MS = 4000    # and this long always does, even after a fragment
MAX_CUE_MS = 6000
MIN_CUE_MS = 900        # shorter cues are held on screen a little longer
TAIL_MS = 250           # keep the text up briefly after the voice stops
GAP_MS = 40             # two cues never touch


@dataclass(frozen=True)
class Word:
    start: int
    end: int
    text: str
    sure: float = 1.0       # how sure the recogniser is, 0 to 1


@dataclass(frozen=True)
class Cue:
    start: int
    end: int
    text: str
    sure: float = 1.0       # of its least certain word


def max_chars(language: str) -> int:
    """Source length that still fits two lines once it is in Korean."""
    return 30 if language in NO_SPACE else 80


def join_words(words: list[Word]) -> str:
    # Whisper keeps the leading space of every word, so joining is enough in all languages.
    return " ".join("".join(word.text for word in words).split())


def build_cues(words: list[Word], language: str, duration_ms: int) -> list[Cue]:
    lines: list[list[Word]] = []
    current: list[Word] = []
    for word in words:
        if word.text.strip() == "":
            continue
        if current:
            text = join_words(current)
            pause = word.start - current[-1].end
            # A very short question and its answer are two people when there is a breath between them.
            if (text[-1:] in SENTENCE_END and (len(text) >= 4 or pause >= BREATH_MS)) or pause >= LONG_PAUSE_MS:
                lines.append(current)
                current = []
            elif pause >= PAUSE_MS:
                # The recogniser often puts the first letter of a line before the silence.
                # It belongs to the words after it, and so does its time.
                kept = len(current) if not is_fragment(text, language) else 0
                if kept > 1 and language in NO_SPACE and len(current[-1].text.strip()) == 1 \
                        and current[-2].text.strip()[-1:] in SOFT_BREAK + SENTENCE_END \
                        and current[-1].text.strip() not in SOFT_BREAK + SENTENCE_END:
                    kept -= 1
                head = current[kept:]
                if kept:
                    lines.append(current[:kept])
                if head:
                    word = Word(word.start, word.end, "".join(w.text for w in head) + word.text, min(word.sure, *(w.sure for w in head)))
                current = []
        current.append(word)
    if current:
        lines.append(current)
    pieces = [piece for line in lines for piece in split_long(line, max_chars(language))]
    return settle([Cue(p[0].start, p[-1].end, join_words(p), min(w.sure for w in p)) for p in pieces], duration_ms)


def is_fragment(text: str, language: str) -> bool:
    """Too little to stand alone on screen, and not a finished sentence."""
    if text[-1:] in SENTENCE_END:
        return False
    return len(text) <= 3 if language in NO_SPACE else " " not in text and len(text) <= 3


def split_long(words: list[Word], limit: int) -> list[list[Word]]:
    """Halve an overlong line near its middle, at a comma or a breath when there is one."""
    text = join_words(words)
    if len(words) < 2 or (len(text) <= limit and words[-1].end - words[0].start <= MAX_CUE_MS):
        return [words]
    whole, passed, best, at = sum(len(w.text) for w in words), 0, None, 1
    for index in range(1, len(words)):
        passed += len(words[index - 1].text)
        cost = abs(passed / whole - 0.5)
        if words[index - 1].text.strip()[-1:] in SOFT_BREAK:
            cost -= 0.25
        if words[index].text.strip()[:1] in SOFT_BREAK + SENTENCE_END:
            cost += 1           # a mark never starts a line
        cost -= min(0.15, max(0, words[index].start - words[index - 1].end) / 2000)
        if best is None or cost < best:
            best, at = cost, index
    return split_long(words[:at], limit) + split_long(words[at:], limit)


def settle(cues: list[Cue], duration_ms: int) -> list[Cue]:
    """Give every cue enough reading time without running into the next one."""
    out: list[Cue] = []
    ordered = sorted((c for c in cues if c.text), key=lambda c: c.start)
    carried, carried_sure = "", 1.0
    for index, cue in enumerate(ordered):
        last = index + 1 == len(ordered)
        limit = duration_ms if last else ordered[index + 1].start - GAP_MS
        text = f"{carried} {cue.text}".strip()
        sure = min(carried_sure, cue.sure)
        start = max(0, cue.start)
        end = min(max(cue.end + TAIL_MS, start + MIN_CUE_MS), limit, duration_ms)
        if end - start >= 200:
            out.append(Cue(start, end, text, sure))
            carried, carried_sure = "", 1.0
        elif not last:
            # Two voices at the same instant: keep the words, share the next cue.
            carried, carried_sure = text, sure
        elif out:
            previous = out.pop()
            out.append(Cue(previous.start, max(previous.end, end), f"{previous.text} {text}", min(previous.sure, sure)))
    return out


# The recogniser learned from subtitle files, and writes their credits where it hears only music or noise.
# Nobody says these in a film.
INVENTED = re.compile(
    r"amara\.?\s?org|dimatorzok|不吝点赞|不吝點贊|明镜与点点|明鏡與點點|字幕(?:志愿者|志願者|by|由)"
    r"|sous-titrage st'? ?501|untertitel(?:ung)? (?:im auftrag|des zdf|von stephanie)|ghiền mì gõ|한글\s?자막\s?by", re.IGNORECASE)
# These a person may really say at the end of a clip, but far more often nobody did.
FAREWELL = re.compile(
    r"thank(?:s| you)(?: so much| very much)? for watching|(?:like and|don't forget to|please) subscribe|we'll be right back"
    r"|ご(?:視聴|清聴)ありがとうござい|チャンネル登録|(?:谢谢|謝謝|感谢|感謝)(?:大家|您|你)?(?:的)?(?:观看|觀看|收看)|订阅|訂閱"
    r"|시청해\s?주셔서 감사|구독과 좋아요|vielen dank fürs zuschauen|merci d'avoir regardé|gracias por ver|hãy subscribe", re.IGNORECASE)


def is_invented(text: str) -> bool:
    return INVENTED.search(text) is not None


def is_farewell(text: str) -> bool:
    return FAREWELL.search(text) is not None


def drop_hallucinations(cues: list[Cue]) -> list[Cue]:
    """Whisper loops on music: the same line many times in a row. Keep the first two."""
    out: list[Cue] = []
    for cue in cues:
        if is_invented(cue.text):
            continue
        if len(out) >= 2 and out[-1].text == cue.text == out[-2].text:
            continue
        out.append(cue)
    return out


READ_PER_SECOND = 13    # Korean letters a viewer reads comfortably
MOST_LETTERS = 36       # two full lines


def room_for(cue: Cue) -> int:
    """How many Korean letters fit the time of the line."""
    return max(8, min(MOST_LETTERS, round((cue.end - cue.start) / 1000 * READ_PER_SECOND)))


def give_reading_time(cues: list[Cue], korean: list[str], duration_ms: int) -> list[Cue]:
    """A long translation of a short cry stays up into the silence after it, never into the next line."""
    out: list[Cue] = []
    for index, (cue, text) in enumerate(zip(cues, korean, strict=True)):
        limit = cues[index + 1].start - GAP_MS if index + 1 < len(cues) else duration_ms
        need = cue.start + round(len(text) / READ_PER_SECOND * 1000)
        out.append(replace(cue, end=max(cue.end, min(need, limit))))
    return out


def polish_korean(text: str) -> str:
    """Subtitles carry no full stop at the end of a line, and one sign for a trailing off."""
    text = re.sub(r"\.{2,}|。{2,}|…+", "…", " ".join(text.split()))
    return re.sub(r"(?<=[^.\s])\.(?=$|\n)", "", text)


# Words that belong to the one after them: a line never ends with one.
LEANING = set("다른 그 이 저 한 두 세 내 네 제 니 우리 이런 그런 저런 어떤 무슨 어느 모든 안 못 더 잘 좀 왜 꼭 막 참 딱 첫 몇 온".split())

# And words that belong to the one before them: a line never starts with one.
BOUND = re.compile(r"(?:것|거|게|건|걸|수|줄|데|때|적|뿐|만큼|채|척|듯|중|김|덕|탓)(?:[은는이가을를에도만야로]|에서|에게|처럼|이야|이다|니까)?[,.?!…]*")


def wrap_korean(text: str, width: int = 20) -> str:
    """At most two balanced lines, broken at a space."""
    text = polish_korean(text)
    if len(text) <= width or " " not in text:
        return text
    middle = len(text) / 2
    spaces = [i for i, ch in enumerate(text) if ch == " "]

    def cost(i: int) -> float:
        # A break after a comma reads better, unless it leaves one line much longer.
        if text[i - 1] in SOFT_BREAK + SENTENCE_END:
            return abs(i - middle) - 6
        torn = text[:i].split(" ")[-1] in LEANING or BOUND.fullmatch(text[i + 1:].split(" ")[0])
        return abs(i - middle) + (5 if torn else 0)

    at = min(spaces, key=cost)
    return polish_korean(text[:at]) + "\n" + text[at + 1:]
