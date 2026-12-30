import json
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import engine
from cues import Cue, Word, build_cues, drop_hallucinations, give_reading_time, is_farewell, room_for, settle, wrap_korean
from hearing import Reading as Heard
from hearing import bare, settle_language, stretches, take, uncovered
from translate import Line, TranslateError, Translator, usable
from voices import group, height, pitch


def words(*items):
    return [Word(start, end, text) for start, end, text in items]


class Cues(unittest.TestCase):
    def test_sentence_end_and_pause_split(self):
        cues = build_cues(words((0, 400, "お前は"), (400, 900, "誰だ？"), (950, 1500, "俺は"), (1500, 1900, "影だ"), (3000, 3600, "行くぞ")), "ja", 10_000)
        self.assertEqual([c.text for c in cues], ["お前は誰だ？", "俺は影だ", "行くぞ"])

    def test_letter_before_the_silence_joins_its_line(self):
        cues = build_cues(words((0, 900, "今"), (1540, 1800, "夜は"), (1800, 2500, "静かだな。")), "ja", 10_000)
        self.assertEqual([(c.start, c.text) for c in cues], [(1540, "今夜は静かだな。")])

    def test_short_question_and_its_answer_are_two_cues(self):
        cues = build_cues(words((0, 400, "どう?"), (700, 1500, "悪くない。")), "ja", 10_000)
        self.assertEqual([c.text for c in cues], ["どう?", "悪くない。"])

    def test_short_answer_stays_alone(self):
        cues = build_cues(words((0, 400, "うん。"), (1200, 1900, "行こう。"), (2600, 2900, "ああ"), (7000, 7600, "雨だ。")), "ja", 10_000)
        self.assertEqual([c.text for c in cues], ["うん。", "行こう。", "ああ", "雨だ。"])

    def test_english_keeps_spaces(self):
        cues = build_cues(words((0, 300, " I"), (300, 600, " am"), (600, 900, " here.")), "en", 5000)
        self.assertEqual(cues[0].text, "I am here.")

    def test_long_line_breaks_at_comma(self):
        line = [Word(i * 100, i * 100 + 100, "あ" if i != 20 else "、") for i in range(40)]
        cues = build_cues(line, "ja", 10_000)
        self.assertTrue(cues[0].text.endswith("、"))
        self.assertEqual(sum(len(c.text) for c in cues), 40)

    def test_never_overlaps_and_stays_inside_the_video(self):
        cues = settle([Cue(0, 100, "a"), Cue(300, 400, "b"), Cue(4900, 5600, "c")], 5000)
        for left, right in zip(cues, cues[1:]):
            self.assertLess(left.end, right.start)
        self.assertLessEqual(max(c.end for c in cues), 5000)
        self.assertIn("c", "".join(c.text for c in cues))

    def test_same_instant_keeps_both_lines(self):
        cues = settle([Cue(1000, 1500, "a"), Cue(1000, 1600, "b")], 5000)
        self.assertEqual("".join(c.text for c in cues).replace(" ", ""), "ab")

    def test_music_loop_is_cut(self):
        self.assertEqual(len(drop_hallucinations([Cue(i, i + 1, "ご視聴") for i in range(9)])), 2)

    def test_credits_of_other_subtitles_are_cut(self):
        heard = ["你好。", "请不吝点赞 订阅 转发 打赏支持明镜与点点栏目", "Subtitles by the Amara.org community", "I subscribe to that."]
        self.assertEqual([c.text for c in drop_hallucinations([Cue(i, i + 1, t) for i, t in enumerate(heard)])], [heard[0], heard[3]])

    def test_farewell_is_suspicious_but_a_plain_line_is_not(self):
        for text in ("ご視聴ありがとうございました", "Thanks for watching!", "We'll be right back."):
            self.assertTrue(is_farewell(text), text)
        for text in ("Thank you.", "ありがとうございました。", "I'll be back.", "谢谢你。", "Are you watching?"):
            self.assertFalse(is_farewell(text), text)

    def test_wrap(self):
        self.assertEqual(wrap_korean("짧은 문장"), "짧은 문장")
        lines = wrap_korean("이 도시에서 살아남으려면 아무도 믿어서는 안 된다고 했잖아").split("\n")
        self.assertEqual(len(lines), 2)


class Translation(unittest.TestCase):
    def test_usable(self):
        self.assertTrue(usable("行くぞ", "가자"))
        self.assertFalse(usable("行くぞ", "行くぞ"))
        self.assertFalse(usable("行くぞ", "  "))
        self.assertFalse(usable("行くぞ", "가" * 200))

    @staticmethod
    def rows(ids, text="문장 {}"):
        return {"lines": [{"id": i, "sense": "", "ko": text.format(i)} for i in ids]}

    def make(self, answers, letters=lambda system, scene: {"A": 0.0, "Y": 0.0}):
        """A translator whose questions are answered here. Drafts run side by side, so calls are kept per kind."""
        translator = Translator("http://unused", "ja", "t", "about")
        calls = {"spoken": [], "meant": [], "notes": [], "again": [], "cast": []}

        def ask(system, prompt, schema, most):
            wanted = schema["properties"]
            if "tries" in wanted:
                calls["again"].append(prompt)
                return answers("again", prompt)
            rows = prompt.split(":\n")[-1].strip("[]").replace("},\n", "}\n").splitlines()
            ids = [json.loads(row)["id"] for row in rows]
            row = wanted["lines"]["items"]["properties"] if "lines" in wanted else {}
            kind = "notes" if "story" in wanted else "cast" if "to" in row else "meant" if "sense" in row else "spoken"
            calls[kind].append((ids, prompt))
            return answers(kind, ids)

        translator.ask = ask
        translator.letters = lambda system, *parts: letters(system, "\n".join(parts))
        return translator, calls

    def test_retries_only_missing_lines(self):
        tried = []

        def answers(kind, ids):
            tried.append(kind)
            return self.rows(i for i in ids if i != 3 or tried.count(kind) > 1)
        translator, calls = self.make(answers)
        korean, doubt = translator.translate([Line("x") for _ in range(5)])
        self.assertEqual((korean, doubt), ([f"문장 {i}" for i in range(5)], set()))
        self.assertEqual([ids for ids, _ in calls["spoken"]], [[0, 1, 2, 3, 4], [3]])

    def test_one_draft_covers_for_the_other(self):
        translator, _ = self.make(lambda kind, ids: self.rows(ids) if kind == "meant" else {})
        self.assertEqual(translator.translate([Line("x")] * 3)[0], ["문장 0", "문장 1", "문장 2"])

    def test_gives_up_when_most_lines_fail(self):
        translator, _ = self.make(lambda kind, ids: {})
        with self.assertRaises(TranslateError):
            translator.translate([Line("x") for _ in range(10)])

    def test_every_line_is_translated_once_in_order(self):
        translator, calls = self.make(lambda kind, ids: self.rows(range(100)))
        self.assertEqual(translator.translate([Line("x") for _ in range(65)])[0], [f"문장 {i}" for i in range(65)])
        for kind in ("spoken", "meant"):
            self.assertEqual(sorted(i for ids, _ in calls[kind] for i in ids), list(range(65)))

    def test_the_better_of_two_translations_wins(self):
        def letters(system, scene):
            # The good line is chosen wherever it stands in the list.
            return {"AB"["B. 이리 줘 봐" in scene]: 0.0} if "Options" in scene else {"Y": 0.0}
        for good in ("spoken", "meant"):
            translator, _ = self.make(lambda kind, ids: self.rows(ids, "이리 줘 봐" if kind == good else "빌려봐"), letters)
            self.assertEqual(translator.translate([Line("貸してみろよ")])[0], ["이리 줘 봐"])

    def test_doubtful_line_is_thought_over(self):
        def letters(system, scene):
            if "Options" not in scene:
                return {"N": 0.0} if "Korean: 빌려봐" in scene else {"Y": 0.0}
            place = scene.split("Options:\n")[1].splitlines()
            return {row[0]: 0.0 for row in place if row.endswith("내놔 봐")} or {"A": 0.0}
        translator, calls = self.make(
            lambda kind, ids: {"tries": ["내놔 봐", "貸して", ""]} if kind == "again" else self.rows(ids, "빌려봐") if 1 in ids else {}, letters)
        korean, doubt = translator.translate([Line("x"), Line("貸してみろよ")])
        self.assertEqual(korean, ["내놔 봐", "내놔 봐"])
        self.assertEqual((len(calls["again"]), doubt), (2, set()))

    def test_undecided_line_goes_to_a_person(self):
        def letters(system, scene):
            return {"A": -1.1, "B": -1.1, "C": -1.1} if "Options" in scene else {"N": 0.0}
        translator, _ = self.make(lambda kind, ids: {"tries": ["나", "다"]} if kind == "again" else self.rows(ids, "가"), letters)
        self.assertEqual(translator.translate([Line("x")])[1], {0})

    def test_notes_go_with_every_draft(self):
        translator, calls = self.make(lambda kind, ids: {"story": "비 오는 밤", "people": [], "terms": []} if kind == "notes" else self.rows(ids))
        lines = [Line("x", "A low", 12)]
        translator.read(lines)
        translator.translate(lines)
        for text in ("비 오는 밤", '"voice": "A low"', '"room": 12'):
            self.assertIn(text, calls["meant"][0][1])
        self.assertEqual(translator.story, "Story: 비 오는 밤")

    def test_speakers_are_decided_before_the_words(self):
        people = [{"name": n, "korean": n, "voice": "", "about": "", "speech": ""} for n in ("렌", "미오", "렌")]

        def answers(kind, ids):
            if kind == "notes":
                return {"story": "", "people": people, "terms": []}
            if kind == "cast":
                return {"lines": [{"id": i, "who": "렌", "to": "미오"} for i in (*ids, 999)]}
            return self.rows(ids)
        translator, calls = self.make(answers)
        lines = [Line("x", "A low") for _ in range(90)]
        translator.read(lines)
        translator.cast(lines)
        self.assertEqual(translator.people, ["렌", "미오"])
        self.assertEqual(sorted(len(ids) for ids, _ in calls["cast"]), [10, 40, 40])
        self.assertEqual({(line.who, line.to) for line in lines}, {("렌", "미오")})
        translator.translate(lines[:5])
        self.assertIn('"who": "렌", "to": "미오"', calls["spoken"][0][1])
        self.assertNotIn("A low", calls["spoken"][0][1])

    def test_one_person_needs_no_casting(self):
        translator, calls = self.make(None)
        translator.people = ["나"]
        translator.cast([Line("x")])
        self.assertEqual(calls["cast"], [])

    def test_long_work_rewrites_its_notes(self):
        parts = iter("123")
        translator, calls = self.make(lambda kind, ids: {"story": f"{next(parts)}부", "people": [], "terms": []})
        translator.read([Line("x") for _ in range(250)])
        self.assertEqual([len(ids) for ids, _ in calls["notes"]], [120, 120, 10])
        self.assertIn("2부", calls["notes"][2][1])
        self.assertIn("3부", translator.notes)

    def test_order_of_the_options_does_not_decide(self):
        translator, _ = self.make(None, lambda system, scene: {"A": 0.0, "B": -5.0})
        self.assertEqual(translator.decide("", "", ["가", "나"]), [0.5, 0.5])


class FakeHearing:
    opened = 0
    again = [[], [], []]

    def __init__(self, *_):
        FakeHearing.opened += 1

    def __enter__(self):
        return self

    def __exit__(self, *_):
        pass

    def transcribe(self, language, on_progress):
        return "ja", [Word(i * 3000, i * 3000 + 900, text) for i, text in enumerate(("いつもの遅れ。", "雨だ。", "行くぞ。"))], 9000

    def listen_again(self, cues, language, on_progress):
        return self.again

    def voices(self, cues):
        return [("A", "low"), ("B", "high"), ("A", "")]


class FakeServer:
    url = "http://unused"

    def __init__(self, *_):
        pass

    def __enter__(self):
        return self

    def __exit__(self, *_):
        pass


class Whole(unittest.TestCase):
    """The steps in order, with stand-ins for the two models."""

    def setUp(self):
        self.kept = engine.Hearing, engine.LlamaServer, engine.extract_audio, Translator.ask, Translator.letters
        engine.Hearing, engine.LlamaServer, engine.extract_audio = FakeHearing, FakeServer, lambda *_: None
        FakeHearing.opened = 0
        FakeHearing.again = [[Heard("いつもの遅れ。", -0.2), Heard("いつものをくれ。", -0.4)], [Heard("雨だ。", -0.1)], [Heard("行くぞ。", -0.9)]]
        self.sure = -9.0

        def ask(translator, system, prompt, schema, most):
            if "story" in schema["properties"]:
                return {"story": "s", "people": [], "terms": []}
            rows = json.loads(prompt.split("Translate these lines:\n")[1])
            return {"lines": [{"id": r["id"], "ko": {"いつものをくれ。": "늘 마시던 걸로."}.get(r["text"], "그래.")} for r in rows]}

        def letters(translator, system, *parts):
            place = "\n".join(parts).split("Options:\n")
            if len(place) == 1:
                return {"Y": 0.0}
            return {row[0]: 0.0 if "をくれ" in row else self.sure for row in place[1].splitlines()}

        Translator.ask, Translator.letters = ask, letters

    def tearDown(self):
        engine.Hearing, engine.LlamaServer, engine.extract_audio, Translator.ask, Translator.letters = self.kept

    def run_it(self, target="ko"):
        return engine.make_subtitles("x", "ja", target, "t", None, 9, {}, lambda _: None).payload()

    def test_the_scene_picks_the_reading(self):
        rows = self.run_it()
        self.assertEqual([r["sourceText"] for r in rows], ["いつものをくれ。", "雨だ。", "行くぞ。"])
        self.assertEqual(rows[0]["text"], "늘 마시던 걸로")
        # The last line was barely audible, so a person is asked to listen.
        self.assertEqual([r.get("check") for r in rows], [None, None, "SOUND"])

    def test_undecided_reading_stays_as_heard_and_is_marked(self):
        self.sure = -0.1
        first = self.run_it()[0]
        self.assertEqual((first["sourceText"], first.get("check")), ("いつもの遅れ。", "SOUND"))

    def test_reading_that_does_not_fit_the_sound_is_not_offered(self):
        FakeHearing.again[0][1] = Heard("いつものをくれ。", -0.7)
        self.assertEqual(self.run_it()[0]["sourceText"], "いつもの遅れ。")

    def test_word_of_the_neighbour_is_not_added(self):
        FakeHearing.again[1] = [Heard("雨だ。", -0.1), Heard("行くぞ。雨だ。", -0.1), Heard("雨だ。行くぞ。", -0.1)]
        self.assertEqual(self.run_it()[1]["sourceText"], "雨だ。")
        self.assertTrue(engine.spills(["Now?", "The vault opens."], 1, "Now? The vault opens."))
        self.assertFalse(engine.spills(["No.", "No, he knew."], 1, "No, he knew it."))

    def test_farewell_is_marked(self):
        FakeHearing.again = [[], [], []]
        kept, FakeHearing.transcribe = FakeHearing.transcribe, lambda *_: ("ja", [Word(0, 900, "ご視聴ありがとうございました。"), Word(4000, 4900, "雨だ。"), Word(7000, 7900, "行くぞ。")], 9000)
        try:
            self.assertEqual([r.get("check") for r in self.run_it()], ["SOUND", None, None])
        finally:
            FakeHearing.transcribe = kept

    def test_same_language_is_only_mended(self):
        self.assertEqual(self.run_it("ja")[0]["text"], "いつものをくれ。")


class Language(unittest.TestCase):
    def test_wrong_choice_is_overruled(self):
        self.assertEqual(settle_language("zh", {"en": 0.95, "zh": 0.01}), "en")

    def test_unsure_or_mixed_film_keeps_the_choice(self):
        self.assertEqual(settle_language("ja", {"en": 0.6, "ja": 0.1}), "ja")
        self.assertEqual(settle_language("ja", {"en": 0.75, "ja": 0.25}), "ja")
        self.assertEqual(settle_language("ja", {}), "ja")

    def test_cantonese_marked_as_chinese_stays(self):
        self.assertEqual(settle_language("zh", {"yue": 0.9, "zh": 0.05}), "zh")

    def test_auto_takes_what_is_heard(self):
        self.assertEqual(settle_language("auto", {"fr": 0.5, "en": 0.3}), "fr")

    def test_samples_count_voice_only(self):
        spoken = [(1000, 3000), (60000, 61000), (90000, 99000)]
        self.assertEqual(take(spoken, 0, 2500), [(1000, 3000), (60000, 60500)])
        self.assertEqual(take(spoken, 2500, 1500), [(60500, 61000), (90000, 91000)])
        self.assertEqual(take(spoken, 11000, 5000), [(98000, 99000)])


class Stretches(unittest.TestCase):
    def test_a_long_silence_cuts_and_a_breath_does_not(self):
        self.assertEqual(stretches([(0, 1000), (2000, 3000), (9000, 9500)]), [(0, 3000), (9000, 9500)])

    def test_never_longer_than_the_recogniser_hears(self):
        self.assertEqual(stretches([(0, 20000), (20500, 27000), (27500, 40000)]), [(0, 27000), (27500, 40000)])


class Skipped(unittest.TestCase):
    """A sentence in the middle of a scene was heard as voice but never written down."""

    def test_voice_without_words_is_found(self):
        heard = words((0, 1200, "a"), (4000, 5000, "b"))
        self.assertEqual(uncovered([(0, 1200), (1700, 3300), (4000, 5000)], heard), [(1700, 3300)])
        self.assertEqual(uncovered([(0, 5000)], heard), [(1200, 4000)])

    def test_breaths_are_left_alone(self):
        self.assertEqual(uncovered([(0, 1500), (1800, 2100)], words((0, 1200, "a"))), [])

    def test_parts_of_one_sentence_are_heard_together(self):
        self.assertEqual(uncovered([(0, 700), (900, 1700), (4000, 4600)], []), [(0, 1700), (4000, 4600)])

    def test_a_word_between_keeps_them_apart(self):
        self.assertEqual(uncovered([(0, 600), (700, 900), (1000, 1600)], words((700, 900, "a"))), [(0, 600), (1000, 1600)])


class Voice(unittest.TestCase):
    def test_pitch(self):
        import numpy as np
        time = np.arange(16000) / 16000
        for hertz in (110, 230):
            tone = sum(np.sin(2 * np.pi * hertz * k * time) / k for k in range(1, 6)).astype(np.float32) * 0.1
            self.assertAlmostEqual(pitch(tone), hertz, delta=4)
        self.assertIsNone(pitch(np.zeros(16000, np.float32)))
        self.assertEqual([height(h) for h in (None, 120, 165, 230)], ["", "low", "", "high"])

    def test_two_voices_are_told_apart(self):
        import numpy as np
        noise = np.random.default_rng(1)

        def say(hertz, bright, seconds):
            time = np.arange(int(16000 * seconds)) / 16000
            tone = sum(np.sin(2 * np.pi * hertz * k * time) * bright ** k for k in range(1, 20))
            return (tone * 0.1 + noise.normal(0, 0.005, len(time))).astype(np.float32)
        who = [0, 1, 0, 0, 1, 1, 0, 1, 0, 1]
        clips = [say(115 + n, 0.6, 1 + n % 3 * 0.3) if w == 0 else say(220 + n, 0.85, 1 + n % 2 * 0.4) for n, w in enumerate(who)]
        self.assertEqual(group(clips), who)
        self.assertEqual(group(clips[:1]), [0])
        self.assertEqual(len(group([np.zeros(100, np.float32)] * 3)), 3)

    def test_bare(self):
        self.assertEqual(bare("え？ 本当、だ。"), bare("え本当だ"))


class Reading(unittest.TestCase):
    def test_long_line_stays_up_into_the_silence(self):
        cues = [Cue(0, 900, "a"), Cue(3000, 3900, "b")]
        self.assertEqual([c.end for c in give_reading_time(cues, ["가" * 26, "가" * 26], 4500)], [2000, 4500])
        self.assertEqual([c.end for c in give_reading_time(cues, ["가", "가"], 4500)], [900, 3900])

    def test_room(self):
        self.assertEqual([room_for(Cue(0, ms, "")) for ms in (300, 2000, 9000)], [8, 26, 36])

    def test_full_stop_goes_and_trailing_off_stays(self):
        self.assertEqual([wrap_korean(t) for t in ("알았어.", "그게...", "1.5배야.", "정말?")], ["알았어", "그게…", "1.5배야", "정말?"])


class FakeSite(BaseHTTPRequestHandler):
    seen, gone = [], False

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["content-length"])))
        FakeSite.seen.append((self.path, body, self.headers["authorization"]))
        if self.headers["authorization"] != "Bearer " + "t" * 40:
            return self.answer(403, {})
        if self.path.endswith("/claim"):
            job = {"id": "j1", "leaseToken": "L", "sourceLanguage": "ja", "targetLanguage": "ko", "title": "T", "description": None,
                   "durationSec": 5, "mediaUrl": "http://x/index.m3u8"} if sum(p.endswith("/claim") for p, *_ in FakeSite.seen) == 1 else None
            return self.answer(200, {"job": job})
        self.answer(404 if FakeSite.gone else 204, None)

    def answer(self, status, body):
        raw = b"" if body is None else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("content-length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def log_message(self, *_):
        pass


class Loop(unittest.TestCase):
    def setUp(self):
        FakeSite.seen, FakeSite.gone = [], False
        self.server = HTTPServer(("127.0.0.1", 0), FakeSite)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.settings = {"SITE_URL": f"http://127.0.0.1:{self.server.server_port}", "ENGINE_NAME": "t", "POLL_SECONDS": "1", "SUBTITLE_ENGINE_TOKEN": "t" * 40, "MIN_FREE_GPU_MB": "9500", "MAX_GPU_USE": "25"}
        self.original, self.load = engine.make_subtitles, engine.card_load
        engine.card_load = lambda: (10_000, 5)

    def tearDown(self):
        engine.make_subtitles, engine.card_load = self.original, self.load
        self.server.shutdown()
        self.server.server_close()

    def paths(self):
        return [path.rsplit("/", 1)[1] for path, *_ in FakeSite.seen]

    def test_finishes_a_job(self):
        engine.make_subtitles = lambda *_: engine.Subtitles("ja", [Cue(0, 1000, "行くぞ")], ["가자"], {0: "SOUND"})
        self.assertEqual(engine.serve(self.settings, once=True), 0)
        self.assertEqual(self.paths(), ["claim", "complete", "claim"])
        self.assertEqual(FakeSite.seen[1][1]["cues"], [{"startMs": 0, "endMs": 1000, "text": "가자", "sourceText": "行くぞ", "check": "SOUND"}])

    def test_reports_failure_and_goes_on(self):
        def fail(*_):
            raise engine.JobError("NO_SPEECH", "music only")
        engine.make_subtitles = fail
        self.assertEqual(engine.serve(self.settings, once=True), 0)
        self.assertEqual(self.paths(), ["claim", "fail", "claim"])
        self.assertEqual(FakeSite.seen[1][1]["reason"], "NO_SPEECH")

    def test_cancelled_job_is_dropped(self):
        FakeSite.gone = True
        engine.make_subtitles = lambda *_: engine.Subtitles("ja", [Cue(0, 1000, "x")], ["가"], {})
        self.assertEqual(engine.serve(self.settings, once=True), 0)
        self.assertNotIn("fail", self.paths())

    def test_leaves_the_job_while_a_game_holds_the_card(self):
        # A render fills the memory; League of Legends left 9.7 GB free and kept the card 36 % busy.
        for load in ((6_000, 5), (9_700, 36)):
            engine.card_load = lambda load=load: load
            self.assertEqual(engine.serve(self.settings, once=True), 0)
            self.assertEqual(self.paths(), [])

    def test_unknown_card_does_not_block_work(self):
        engine.card_load = lambda: None
        engine.make_subtitles = lambda *_: engine.Subtitles("ja", [Cue(0, 1000, "x")], ["가"], {})
        self.assertEqual(engine.serve(self.settings, once=True), 0)
        self.assertIn("complete", self.paths())

    def test_wrong_token_stops(self):
        self.assertEqual(engine.serve({**self.settings, "SUBTITLE_ENGINE_TOKEN": "z" * 40}, once=True), 2)


class Wrap(unittest.TestCase):
    def test_breaks_after_a_comma_near_the_middle(self):
        self.assertEqual(wrap_korean("켄타 말인데, 걔 내일 아침에 도쿄를 떠난대."), "켄타 말인데,\n걔 내일 아침에 도쿄를 떠난대")

    def test_word_that_leans_on_the_next_does_not_end_a_line(self):
        self.assertEqual(wrap_korean("범죄 현장 말고 다른 데서 얘기 좀 할까?"), "범죄 현장 말고 다른 데서\n얘기 좀 할까?")

    def test_bound_word_does_not_start_a_line(self):
        self.assertEqual(wrap_korean("아침 일찍 일한다는 게 유일한 자랑입니다"), "아침 일찍 일한다는 게\n유일한 자랑입니다")

    def test_far_comma_does_not_unbalance_the_lines(self):
        self.assertEqual(wrap_korean("아, 그 사람은 어제 저녁에 이미 여기를 떠났습니다"), "아, 그 사람은 어제 저녁에\n이미 여기를 떠났습니다")


class SendResult(unittest.TestCase):
    class FlakySite:
        def __init__(self, *errors):
            self.errors, self.calls = list(errors), 0

        def post(self, path, body):
            self.calls += 1
            if self.errors:
                raise self.errors.pop(0)
            return {}

    @staticmethod
    def http(code):
        return engine.urllib.error.HTTPError("http://site", code, "", None, None)

    def test_short_outage_does_not_lose_the_work(self):
        site = self.FlakySite(OSError("down"), self.http(502))
        engine.send_result(site, "/jobs/1", {}, waits=(0, 0))
        self.assertEqual(site.calls, 3)

    def test_refused_result_is_not_sent_again(self):
        site = self.FlakySite(self.http(422))
        with self.assertRaises(OSError):
            engine.send_result(site, "/jobs/1", {}, waits=(0, 0))
        self.assertEqual(site.calls, 1)

    def test_cancelled_job_stops_at_once(self):
        site = self.FlakySite(engine.JobGone("1"))
        with self.assertRaises(engine.JobGone):
            engine.send_result(site, "/jobs/1", {}, waits=(0,))
        self.assertEqual(site.calls, 1)


if __name__ == "__main__":
    unittest.main()
