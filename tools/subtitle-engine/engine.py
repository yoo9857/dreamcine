"""Dreamfixo subtitle engine.

Runs on a PC with a GPU, outside the web server. It asks the site for work, so the PC needs no open port:
claim a job -> read the sound of the video -> recognise speech -> translate to Korean -> send the cues back.

    python engine.py            keep working until stopped
    python engine.py --once     do the waiting jobs, then stop
    python engine.py --file video.mp4 --language ja --out out.vtt      try one local file, no site needed
"""
from __future__ import annotations

import argparse
import json
import logging
import os
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, replace
from difflib import SequenceMatcher
from pathlib import Path

from cues import Cue, build_cues, drop_hallucinations, give_reading_time, is_farewell, room_for, wrap_korean
from hearing import Hearing, Reading, bare
from translate import SLOTS, Line, TranslateError, Translator

HERE = Path(__file__).resolve().parent
log = logging.getLogger("subtitle-engine")

NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


class JobError(RuntimeError):
    def __init__(self, reason: str, message: str):
        super().__init__(message)
        self.reason = reason


class JobGone(RuntimeError):
    """The creator cancelled, or the site gave the job to another engine."""


def load_settings() -> dict[str, str]:
    settings = {
        "SITE_URL": "https://dreamfixo.com",
        "ENGINE_NAME": "home-pc",
        "WHISPER_MODEL": str(HERE / "models" / "faster-whisper-large-v3"),
        "WHISPER_COMPUTE": "int8_float16",
        "LLAMA_SERVER": str(HERE / "bin" / "llama-server.exe"),
        "LLAMA_MODEL": str(HERE / "models" / "gemma-4-12b-it-Q4_K_M.gguf"),
        "LLAMA_PORT": "8790",
        "POLL_SECONDS": "20",
        "MIN_FREE_GPU_MB": "9500",
        "MAX_GPU_USE": "25",
    }
    file = HERE / "engine.env"
    if file.exists():
        for line in file.read_text(encoding="utf-8").splitlines():
            if line.strip() and not line.lstrip().startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                settings[key.strip()] = value.strip()
    settings.update({key: os.environ[key] for key in (*settings, "SUBTITLE_ENGINE_TOKEN") if os.environ.get(key)})
    return settings


class Site:
    def __init__(self, url: str, token: str):
        self.base = url.rstrip("/") + "/api/subtitle-engine"
        self.token = token

    def post(self, path: str, body: dict) -> dict:
        request = urllib.request.Request(self.base + path, json.dumps(body).encode(), {
            "content-type": "application/json",
            "authorization": f"Bearer {self.token}",
            "user-agent": "subtitle-engine/1",
        })
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                raw = response.read()
        except urllib.error.HTTPError as error:
            if error.code == 404 and "/jobs/" in path:
                raise JobGone(path) from None
            raise
        return json.loads(raw) if raw else {}


class Lease:
    """Reports progress and keeps the job ours while a long step runs."""

    def __init__(self, site: Site, job: dict):
        self.site, self.job = site, job
        self.progress, self.gone = 0, False
        self.stop = threading.Event()
        self.thread = threading.Thread(target=self.run, daemon=True)

    def run(self) -> None:
        while not self.stop.wait(10):
            self.send()

    def send(self) -> None:
        try:
            self.site.post(f"/jobs/{self.job['id']}/progress", {"leaseToken": self.job["leaseToken"], "progress": self.progress})
        except JobGone:
            self.gone = True
        except OSError as error:
            log.warning("progress not sent: %s", error)

    def update(self, percent: float) -> None:
        self.progress = max(self.progress, min(99, int(percent)))
        if self.gone:
            raise JobGone(self.job["id"])

    def __enter__(self) -> "Lease":
        self.thread.start()
        return self

    def __exit__(self, *_: object) -> None:
        self.stop.set()
        self.thread.join(timeout=35)


def extract_audio(source: str, target: Path, seconds: int | None) -> None:
    command = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-y"]
    if source.startswith(("http://", "https://")):
        command += ["-protocol_whitelist", "http,https,tcp,tls,crypto", "-rw_timeout", "30000000"]
    command += ["-i", source, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(target)]
    try:
        subprocess.run(command, check=True, capture_output=True, timeout=max(300, (seconds or 0) * 2), creationflags=NO_WINDOW)
    except subprocess.CalledProcessError as error:
        raise JobError("MEDIA", error.stderr.decode("utf-8", "replace")[-400:]) from None
    except subprocess.TimeoutExpired:
        raise JobError("MEDIA", "reading the sound took too long") from None


class LlamaServer:
    def __init__(self, settings: dict[str, str]):
        self.settings = settings
        self.url = f"http://127.0.0.1:{settings['LLAMA_PORT']}"
        self.process: subprocess.Popen | None = None

    def __enter__(self) -> "LlamaServer":
        self.log = open(HERE / "llama-server.log", "wb")
        self.process = subprocess.Popen([
            self.settings["LLAMA_SERVER"], "-m", self.settings["LLAMA_MODEL"],
            "--host", "127.0.0.1", "--port", self.settings["LLAMA_PORT"],
            "-ngl", "99", "-c", "16384", "-np", str(SLOTS), "-kvu", "-fa", "on", "--jinja", "--no-webui",
        ], stdout=self.log, stderr=subprocess.STDOUT, creationflags=NO_WINDOW)
        deadline = time.monotonic() + 180
        while time.monotonic() < deadline:
            if self.process.poll() is not None:
                break
            try:
                with urllib.request.urlopen(self.url + "/health", timeout=2) as response:
                    if response.status == 200:
                        return self
            except OSError:
                time.sleep(0.5)
        self.__exit__()
        raise JobError("TRANSLATE", "the translation model did not start, see llama-server.log")

    def __exit__(self, *_: object) -> None:
        if self.process is not None and self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(10)
            except subprocess.TimeoutExpired:
                self.process.kill()
        self.log.close()


WORSE = 0.4             # a reading may fit the sound this much worse than the first one and still win
LIKELY = 0.6            # and it has to be this likely in the scene
FAINT = -0.45           # sound this unclear is worth a second look by a person


@dataclass(frozen=True)
class Subtitles:
    language: str
    cues: list[Cue]
    korean: list[str]
    checks: dict[int, str]      # line number -> why a person should look: SOUND or MEANING

    def payload(self) -> list[dict]:
        rows = []
        for index, (cue, line) in enumerate(zip(self.cues, self.korean, strict=True)):
            row = {"startMs": cue.start, "endMs": cue.end, "text": wrap_korean(line)[:200], "sourceText": cue.text[:200]}
            if index in self.checks:
                row["check"] = self.checks[index]
            rows.append(row)
        return rows


def pick_readings(translator: Translator, cues: list[Cue], heard: list[list[Reading]], on_progress) -> tuple[list[Cue], set[int]]:
    """Between readings that sound alike, the scene decides. Also returns the lines a person should listen to."""
    texts = [cue.text for cue in cues]

    def pick(i: int) -> tuple[str, bool]:
        first = next((r.score for r in heard[i] if bare(r.text) == bare(texts[i])), None)
        others = [
            r for r in heard[i]
            if bare(r.text) != bare(texts[i]) and (first is None or r.score >= first - WORSE) and not spills(texts, i, r.text)
        ]
        if not others:
            return texts[i], first is not None and first < FAINT
        options, sounds = [texts[i], *(r.text for r in others)], [first, *(r.score for r in others)]
        chances = translator.choose(texts, i, options)
        best = max(range(len(options)), key=lambda n: chances[n])
        unclear = chances[best] < LIKELY and any(differ(options[best], o) for n, o in enumerate(options) if chances[n] > 0.15)
        if chances[best] < LIKELY:
            best = 0
        return options[best], unclear or (sounds[best] is not None and sounds[best] < FAINT)

    picked = translator.each(pick, list(range(len(cues))), on_progress)
    for cue, (text, _) in zip(cues, picked):
        if text != cue.text:
            log.debug("%r -> %r", cue.text, text)
    return [replace(cue, text=text) for cue, (text, _) in zip(cues, picked)], {i for i, (_, unclear) in enumerate(picked) if unclear}


def spills(texts: list[str], i: int, reading: str) -> bool:
    """The clip caught a word of the neighbouring line, which already has its own subtitle."""
    before, after = (bare(texts[n]) if 0 <= n < len(texts) else "" for n in (i - 1, i + 1))
    own, other = bare(texts[i]), bare(reading)
    return bool(
        before and other.startswith(before) and not own.startswith(before)
        or after and other.endswith(after) and not own.endswith(after))


def differ(one: str, other: str) -> bool:
    """Different words, not another spelling of the same ones."""
    return SequenceMatcher(None, bare(one), bare(other)).ratio() < 0.8


def make_subtitles(source: str, language: str, target: str, title: str, about: str | None, seconds: int | None,
                   settings: dict[str, str], on_progress) -> Subtitles:
    with tempfile.TemporaryDirectory(prefix="ilog-subtitle-") as folder:
        audio = Path(folder) / "audio.wav"
        extract_audio(source, audio, seconds)
        on_progress(5)
        try:
            with Hearing(audio, settings) as hearing:
                detected, words, duration_ms = hearing.transcribe(language, lambda part: on_progress(5 + 15 * part))
                cues = drop_hallucinations(build_cues(words, detected, duration_ms))
                if not cues:
                    raise JobError("NO_SPEECH", "no speech found")
                log.info("heard %d lines in %s", len(cues), detected)
                heard = hearing.listen_again(cues, detected, lambda part: on_progress(20 + 15 * part))
                voices = hearing.voices(cues)
        except (RuntimeError, ValueError) as error:
            if isinstance(error, (JobError, JobGone)):
                raise
            raise JobError("TRANSCRIBE", str(error)) from error

    def lines() -> list[Line]:
        return [Line(cue.text, " ".join(voice).strip(), room_for(cue)) for cue, voice in zip(cues, voices, strict=True)]

    # The card cannot hold both models, so the recogniser is closed before this one opens.
    try:
        with LlamaServer(settings) as server:
            translator = Translator(server.url, detected, title, about)
            translator.read(lines())
            on_progress(40)
            cues, unclear = pick_readings(translator, cues, heard, lambda part: on_progress(40 + 10 * part))
            checks = {i: "SOUND" for i in [*unclear, *(i for i, cue in enumerate(cues) if is_farewell(cue.text))]}
            if detected == target:
                return Subtitles(detected, cues, [cue.text for cue in cues], checks)
            script = lines()
            translator.cast(script, lambda part: on_progress(50 + 5 * part))
            korean, doubt = translator.translate(script, lambda part: on_progress(55 + 43 * part))
    except (TranslateError, OSError) as error:
        raise JobError("TRANSLATE", str(error)) from error
    checks = {i: "MEANING" for i in doubt} | checks
    return Subtitles(detected, give_reading_time(cues, korean, duration_ms), korean, checks)


def send_result(site: Site, path: str, body: dict, waits: tuple[int, ...] = (5, 20, 60, 120)) -> None:
    for wait in (*waits, None):
        try:
            site.post(path + "/complete", body)
            return
        except OSError as error:  # HTTPError is an OSError too
            refused = isinstance(error, urllib.error.HTTPError) and error.code < 500 and error.code != 429
            if refused or wait is None:
                raise
            log.warning("result not sent, trying again in %ds: %s", wait, error)
            time.sleep(wait)


def work(site: Site, job: dict, settings: dict[str, str]) -> None:
    started = time.monotonic()
    log.info("job %s: %s (%ds, %s)", job["id"], job["title"], job["durationSec"], job["sourceLanguage"])
    path = f"/jobs/{job['id']}"
    try:
        with Lease(site, job) as lease:
            made = make_subtitles(
                job["mediaUrl"], job["sourceLanguage"], job["targetLanguage"], job["title"], job["description"],
                job["durationSec"], settings, lease.update)
            # Still under the lease: a short outage must not throw the finished work away.
            send_result(site, path, {"leaseToken": job["leaseToken"], "detectedLanguage": made.language, "cues": made.payload()})
        log.info("job %s done in %.0fs", job["id"], time.monotonic() - started)
    except JobGone:
        log.info("job %s was cancelled", job["id"])
    except Exception as error:  # one bad video must not stop the engine
        reason = error.reason if isinstance(error, JobError) else "UNKNOWN"
        log.error("job %s failed (%s): %s", job["id"], reason, error, exc_info=not isinstance(error, JobError))
        try:
            site.post(path + "/fail", {"leaseToken": job["leaseToken"], "reason": reason})
        except (JobGone, OSError) as report_error:
            log.warning("failure not reported: %s", report_error)


def card_load() -> tuple[int, int] | None:
    """Free memory in MB and how busy the card is in percent, averaged over a few seconds."""
    seen = []
    try:
        for turn in range(5):
            if turn:
                time.sleep(1)
            out = subprocess.run(["nvidia-smi", "--query-gpu=memory.free,utilization.gpu", "--format=csv,noheader,nounits"],
                                 capture_output=True, text=True, timeout=20, creationflags=NO_WINDOW, check=True).stdout
            seen.append([int(value) for value in out.splitlines()[0].split(",")])
    except (OSError, subprocess.SubprocessError, ValueError, IndexError):
        return None
    return min(free for free, _ in seen), sum(use for _, use in seen) // len(seen)


def card_is_busy(settings: dict[str, str]) -> bool:
    """A game or a render holds the card: sharing it makes both crawl, so leave the job for later.

    A render fills the memory. A game may leave most of it free, but keeps the card working.
    """
    load = card_load()
    return load is not None and (load[0] < int(settings["MIN_FREE_GPU_MB"]) or load[1] > int(settings["MAX_GPU_USE"]))


def serve(settings: dict[str, str], once: bool) -> int:
    token = settings.get("SUBTITLE_ENGINE_TOKEN", "")
    if len(token) < 32:
        log.error("SUBTITLE_ENGINE_TOKEN is missing or shorter than 32 characters (engine.env)")
        return 2
    site = Site(settings["SITE_URL"], token)
    log.info("waiting for work from %s", settings["SITE_URL"])
    resting = False
    while True:
        if card_is_busy(settings):
            if not resting:
                log.info("another program is using the graphics card, waiting for it")
            resting = True
            if once:
                return 0
            time.sleep(int(settings["POLL_SECONDS"]))
            continue
        resting = False
        try:
            job = site.post("/claim", {"engine": settings["ENGINE_NAME"]})["job"]
        except urllib.error.HTTPError as error:
            if error.code in (401, 403):
                log.error("the site refused the token")
                return 2
            log.warning("site answered %d", error.code)
            job = None
        except OSError as error:
            log.warning("site not reachable: %s", error)
            job = None
        if job is not None:
            work(site, job, settings)
        elif once:
            return 0
        else:
            time.sleep(int(settings["POLL_SECONDS"]))


def stamp(ms: int) -> str:
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02}.{ms % 1000:03}"


def try_file(args: argparse.Namespace, settings: dict[str, str]) -> int:
    started = time.monotonic()
    try:
        made = make_subtitles(
            args.file, args.language, "ko", args.title or Path(args.file).stem, None, None, settings, lambda _: None)
    except JobError as error:
        log.error("%s: %s", error.reason, error)
        return 1
    blocks = [f"{stamp(c['startMs'])} --> {stamp(c['endMs'])}\n{c['text']}\n" for c in made.payload() if c["text"]]
    Path(args.out).write_text("WEBVTT\n\n" + "\n".join(blocks), encoding="utf-8")
    Path(args.out).with_suffix(".json").write_text(
        json.dumps({"language": made.language, "cues": made.payload()}, ensure_ascii=False, indent=1), encoding="utf-8")
    log.info("%s -> %s, %d lines, %.0fs", made.language, args.out, len(blocks), time.monotonic() - started)
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--once", action="store_true")
    parser.add_argument("--file")
    parser.add_argument("--language", default="auto")
    parser.add_argument("--title")
    parser.add_argument("--out", default="out.vtt")
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s", stream=sys.stdout)
    settings = load_settings()
    return try_file(args, settings) if args.file else serve(settings, args.once)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(130)
