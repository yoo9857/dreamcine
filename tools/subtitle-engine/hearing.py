"""Speech recognition: what was said, when, how sure we are, and what else it could have been."""
from __future__ import annotations

import gc
import os
import re
from dataclasses import dataclass
from pathlib import Path

from cues import Cue, Word
from voices import group, height, pitch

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

    def transcribe(self, language: str, on_progress) -> tuple[str, list[Word], int]:
        from faster_whisper import BatchedInferencePipeline
        from faster_whisper.vad import VadOptions

        voice = VadOptions(min_silence_duration_ms=500, speech_pad_ms=200)
        if language == "auto":
            language, _, _ = self.model.detect_language(
                self.sound, vad_filter=True, vad_parameters=voice, language_detection_segments=4)
        segments, info = BatchedInferencePipeline(model=self.model).transcribe(
            self.sound,
            language=language,
            initial_prompt=STYLE.get(language),
            batch_size=BATCH,
            beam_size=5,
            word_timestamps=True,
            vad_filter=True,
            vad_parameters=voice,
        )
        words: list[Word] = []
        for segment in segments:
            # A guess this poor is music or noise, not speech.
            if segment.avg_logprob < -1.0:
                continue
            words += [Word(round(w.start * 1000), round(w.end * 1000), w.word, w.probability) for w in segment.words or []]
            on_progress(0.9 * segment.end / max(info.duration, 0.1))
        return language, self.fill_gaps(words, language), round(info.duration * 1000)

    def fill_gaps(self, words: list[Word], language: str) -> list[Word]:
        """The recogniser hears half a minute at a time and sometimes jumps over a sentence in the middle.

        Where a voice was found but no word was written, listen to that stretch alone.
        """
        from faster_whisper.vad import VadOptions, get_speech_timestamps

        spoken = [(round(s["start"] * 1000 / RATE), round(s["end"] * 1000 / RATE)) for s in get_speech_timestamps(
            self.sound, VadOptions(min_silence_duration_ms=150, speech_pad_ms=0))]
        found: list[Word] = []
        for start, end in uncovered(spoken, words):
            begin = max(0, start - PAD_MS)
            segments, _ = self.model.transcribe(
                self.sound[begin * RATE // 1000: (end + PAD_MS) * RATE // 1000], language=language,
                initial_prompt=STYLE.get(language), beam_size=5, word_timestamps=True, condition_on_previous_text=False)
            near = bare("".join(w.text for w in words if w.end > begin - 1500 and w.start < end + 1500))
            for segment in segments:
                # Words take less time on paper than in the mouth, "68" for one. Do not write them twice.
                if segment.avg_logprob < -0.8 or segment.no_speech_prob > 0.6 or bare(segment.text) in near:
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
                    if bare(text) and bare(text) not in kept:
                        kept[bare(text)] = Reading(text, score)
                readings = list(kept.values())[:CANDIDATES]
                found.append([r for r in readings if r.score > readings[0].score - CLOSE])
            on_progress(len(found) / len(cues))
        return found
