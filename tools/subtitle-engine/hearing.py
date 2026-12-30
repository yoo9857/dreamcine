"""Speech recognition: what was said, when, how sure we are, and what else it could have been."""
from __future__ import annotations

import gc
import logging
import os
import re
from dataclasses import dataclass
from pathlib import Path

from cues import Cue, Word, is_farewell, is_invented
from voices import group, height, pitch

log = logging.getLogger("subtitle-engine")

# Without an example the recogniser leaves out punctuation, and lines of two people run together.
STYLE = {
    "ja": "え、本当？　うん、そうだよ。じゃあ、行こうか。",
    "en": "Oh, really? Yes, that's right. Well then, let's go.",
    "zh": "啊，真的吗？嗯，是的。那么，我们走吧。",
    "es": "¿Ah, de verdad? Sí, así es. Bueno, vamos.",
    "fr": "Ah, vraiment ? Oui, c'est ça. Alors, allons-y.",
    "de": "Ach, wirklich? Ja, genau. Also, gehen wir.",
    "vi": "Ồ, thật sao? Vâng, đúng vậy. Vậy thì, đi thôi.",
}

RATE = 16000
BATCH = 4
WIDTH = 8           # beams, so also how many candidates come back
CANDIDATES = 4      # different readings kept for one line
CLOSE = 0.7         # a reading this much worse than the best one is not worth asking about
MISSED_MS = 450     # a voice this long without a word was skipped by the recogniser
CUT_MS = 3000       # the recogniser never hears across a silence this long
LONGEST_MS = 28000  # it hears half a minute at a time
SAMPLE_MS = 10000   # voice this long tells the language
SAMPLES = 8
CERTAIN = 0.7       # the language heard must be at least this likely to overrule the creator,
UNLIKELY = 0.15     # and the chosen one at most this. A film in two languages keeps the choice.
SAME_SPEECH = ({"zh", "yue"}, {"no", "nn"})
PAD_MS = 150        # a clip starts a little early: the first sound of a line is easily cut


@dataclass(frozen=True)
class Reading:
    text: str
    score: float    # mean log probability per token, 0 is certain


def bare(text: str) -> str:
    """The words alone, to see whether two readings differ in more than punctuation."""
    return re.sub(r"[\W_]+", "", text).lower()


def uncovered(spoken: list[tuple[int, int]], words: list[Word]) -> list[tuple[int, int]]:
    """Stretches of voice without a word, long enough to hold one. Neighbours are joined into one sentence."""
    left: list[tuple[int, int]] = []
    for start, end in spoken:
        at = start
        for word in sorted((w for w in words if w.end > start and w.start < end), key=lambda w: w.start):
            left.append((at, word.start))
            at = max(at, word.end)
        left.append((at, end))
    joined: list[tuple[int, int]] = []
    for start, end in ((s, e) for s, e in left if e - s >= MISSED_MS):
        if joined and start - joined[-1][1] < 1200 and not any(joined[-1][1] <= w.start < start for w in words):
            joined[-1] = (joined[-1][0], end)
        else:
            joined.append((start, end))
    return joined


def stretches(spoken: list[tuple[int, int]]) -> list[tuple[int, int]]:
    """Voices close to each other, heard in one go.

    The recogniser's own way glues all voices together without the silences. A word at such a seam then
    lands on the wrong side, seconds or minutes from where it was said.
    """
    out: list[tuple[int, int]] = []
    for start, end in spoken:
        if out and start - out[-1][1] < CUT_MS and end - out[-1][0] <= LONGEST_MS:
            out[-1] = (out[-1][0], end)
        else:
            out.append((start, end))
    return out


def take(spoken: list[tuple[int, int]], at: int, length: int) -> list[tuple[int, int]]:
    """The parts of the video that hold this much voice, counting voice only."""
    out: list[tuple[int, int]] = []
    for start, end in spoken:
        if length > 0 and at < end - start:
            part = (start + at, min(end, start + at + length))
            out.append(part)
            length -= part[1] - part[0]
        at = max(0, at - (end - start))
    return out


def settle_language(chosen: str, shares: dict[str, float]) -> str:
    """The creator's choice, unless the voices clearly speak something else."""
    if not shares:
        return chosen
    heard = max(shares, key=lambda language: shares[language])
    if chosen == "auto":
        return heard
    if any({chosen, heard} <= same for same in SAME_SPEECH):
        return chosen
    return heard if shares[heard] >= CERTAIN and shares.get(chosen, 0.0) <= UNLIKELY else chosen


class Hearing:
    """Holds the recogniser on the card. The translator needs the same memory, so close it in between."""

    def __init__(self, audio: Path, settings: dict[str, str]):
        # The CUDA libraries come with the translation runtime; the recogniser needs the same ones.
        runtime = str(Path(settings["LLAMA_SERVER"]).parent)
        if runtime not in os.environ["PATH"].split(os.pathsep):
            os.environ["PATH"] = runtime + os.pathsep + os.environ["PATH"]
        from faster_whisper import WhisperModel, decode_audio

        self.sound = decode_audio(str(audio))
        self.model = WhisperModel(settings["WHISPER_MODEL"], device="cuda", compute_type=settings["WHISPER_COMPUTE"])

    def __enter__(self) -> "Hearing":
        return self

    def __exit__(self, *_: object) -> None:
        del self.model
        gc.collect()

    def spoken(self, silence_ms: int, pad_ms: int) -> list[tuple[int, int]]:
        """Where there are voices, in milliseconds."""
        from faster_whisper.vad import VadOptions, get_speech_timestamps

        found = get_speech_timestamps(self.sound, VadOptions(
            min_silence_duration_ms=silence_ms, speech_pad_ms=pad_ms, max_speech_duration_s=LONGEST_MS / 1000))
        return [(round(s["start"] * 1000 / RATE), round(s["end"] * 1000 / RATE)) for s in found]

    def language_shares(self, spoken: list[tuple[int, int]]) -> dict[str, float]:
        """How likely each language is, from samples spread over the voices of the whole video."""
        import numpy as np

        if not spoken:
            return {}
        total = sum(end - start for start, end in spoken)
        count = min(SAMPLES, max(1, round(total / SAMPLE_MS)))
        picked = [
            np.concatenate([self.sound[start * RATE // 1000: end * RATE // 1000] for start, end in take(spoken, total * i // count, SAMPLE_MS)])
            for i in range(count)]
        shares: dict[str, float] = {}
        for at in range(0, len(picked), BATCH):
            for result in self.model.model.detect_language(self._encode(picked[at: at + BATCH])):
                for token, share in result:
                    language = token.strip("<|>")
                    shares[language] = shares.get(language, 0.0) + share / len(picked)
        return shares

    def transcribe(self, language: str, on_progress) -> tuple[str, list[Word], int]:
        from faster_whisper import BatchedInferencePipeline

        spoken = self.spoken(500, 200)
        chosen, language = language, settle_language(language, self.language_shares(spoken))
        if chosen not in ("auto", language):
            log.warning("the video was marked %s but the voices speak %s, using %s", chosen, language, language)
        if not spoken:
            return language, [], round(len(self.sound) * 1000 / RATE)
        segments, info = BatchedInferencePipeline(model=self.model).transcribe(
            self.sound,
            language=language,
            initial_prompt=STYLE.get(language),
            batch_size=BATCH,
            beam_size=5,
            word_timestamps=True,
            vad_filter=False,
            clip_timestamps=[{"start": start / 1000, "end": end / 1000} for start, end in stretches(spoken)],
        )
        words: list[Word] = []
        for segment in segments:
            # A guess this poor is music or noise, not speech.
            # "Thanks for watching" often stands where something else was said, so that part is heard once more below.
            if segment.avg_logprob < -1.0 or is_invented(segment.text) or is_farewell(segment.text):
                continue
            words += [Word(round(w.start * 1000), round(w.end * 1000), w.word, w.probability) for w in segment.words or []]
            on_progress(0.9 * segment.end / max(info.duration, 0.1))
        return language, self.fill_gaps(words, language), round(info.duration * 1000)

    def fill_gaps(self, words: list[Word], language: str) -> list[Word]:
        """The recogniser hears half a minute at a time and sometimes jumps over a sentence in the middle.

        Where a voice was found but no word was written, listen to that stretch alone.
        """
        found: list[Word] = []
        for start, end in uncovered(self.spoken(150, 0), words):
            begin = max(0, start - PAD_MS)
            segments, _ = self.model.transcribe(
                self.sound[begin * RATE // 1000: (end + PAD_MS) * RATE // 1000], language=language,
                initial_prompt=STYLE.get(language), beam_size=5, word_timestamps=True, condition_on_previous_text=False)
            near = bare("".join(w.text for w in words if w.end > begin - 1500 and w.start < end + 1500))
            for segment in segments:
                # Words take less time on paper than in the mouth, "68" for one. Do not write them twice.
                if segment.avg_logprob < -0.8 or segment.no_speech_prob > 0.6 or bare(segment.text) in near \
                        or is_invented(segment.text):
                    continue
                found += [Word(begin + round(w.start * 1000), begin + round(w.end * 1000), w.word, w.probability) for w in segment.words or []]
        return sorted(words + found, key=lambda w: w.start)

    def clip(self, cues: list[Cue], index: int):
        cue = cues[index]
        end = min(cue.end, cues[index + 1].start) if index + 1 < len(cues) else cue.end
        return self.sound[max(0, cue.start - PAD_MS) * RATE // 1000: end * RATE // 1000]

    def voices(self, cues: list[Cue]) -> list[tuple[str, str]]:
        """For every line a letter for the voice, and whether it is low or high."""
        clips = [self.clip(cues, index) for index in range(len(cues))]
        letters = [chr(65 + number) for number in group(clips)]
        return [(letter, height(pitch(clip))) for letter, clip in zip(letters, clips, strict=True)]

    def _tokenizer(self, language: str):
        from faster_whisper.tokenizer import Tokenizer

        return Tokenizer(self.model.hf_tokenizer, self.model.model.is_multilingual, task="transcribe", language=language)

    def _encode(self, clips: list):
        import numpy as np
        from faster_whisper.audio import pad_or_trim

        return self.model.encode(np.stack([pad_or_trim(self.model.feature_extractor(clip)[..., :-1]) for clip in clips]))

    def listen_again(self, cues: list[Cue], language: str, on_progress) -> list[list[Reading]]:
        """Hear every line once more on its own and keep each different result, best first.

        How sure the recogniser says it is does not help: it was 98 % sure of a line it had misheard.
        Away from its neighbours the same line often comes out right.
        """
        tokenizer = self._tokenizer(language)
        start = self.model.get_prompt(tokenizer, tokenizer.encode(STYLE.get(language, "")), without_timestamps=True)
        found: list[list[Reading]] = []
        for at in range(0, len(cues), BATCH):
            group = range(at, min(at + BATCH, len(cues)))
            results = self.model.model.generate(
                self._encode([self.clip(cues, i) for i in group]), [start] * len(group),
                beam_size=WIDTH, num_hypotheses=WIDTH, return_scores=True, max_length=len(start) + 120)
            for result in results:
                kept: dict[str, Reading] = {}
                for tokens, score in zip(result.sequences_ids, result.scores):
                    text = tokenizer.decode(tokens).strip()
                    if bare(text) and bare(text) not in kept and not is_invented(text):
                        kept[bare(text)] = Reading(text, score)
                readings = list(kept.values())[:CANDIDATES]
                found.append([r for r in readings if r.score > readings[0].score - CLOSE])
            on_progress(len(found) / len(cues))
        return found
