import Testing
@testable import Ilog

struct WatchMeterTests {
    private func run(_ meter: inout WatchMeter, from start: Double, seconds: Double, playing: Bool = true) -> [WatchMeter.Event] {
        stride(from: start, through: start + seconds, by: 0.25).flatMap { meter.tick(at: $0, isPlaying: playing) }
    }

    @Test func countsOneViewAfterThirtySeconds() {
        var meter = WatchMeter()
        #expect(!run(&meter, from: 0, seconds: 29).contains(.countView))
        #expect(run(&meter, from: 29, seconds: 2).filter { $0 == .countView }.count == 1)
        #expect(!run(&meter, from: 31, seconds: 60).contains(.countView))
    }

    @Test func seekingIsNotWatching() {
        var meter = WatchMeter()
        _ = run(&meter, from: 0, seconds: 5)
        #expect(!run(&meter, from: 500, seconds: 5).contains(.countView))
    }

    @Test func savesStayUnderServerLimit() {
        var meter = WatchMeter()
        let saves = run(&meter, from: 0, seconds: 60).filter { if case .save = $0 { true } else { false } }
        #expect(saves.count == 4)
    }

    @Test func pauseDoesNotSaveTheSameSecondTwice() {
        var meter = WatchMeter()
        #expect(meter.flush(at: 12.3) == .save(seconds: 12))
        #expect(meter.flush(at: 12.9) == nil)
        #expect(meter.flush(at: .nan) == nil)
    }
}

struct WebVTTTests {
    private let vtt = WebVTT("WEBVTT\r\n\r\n1\r\n00:00:01.000 --> 00:00:02.500 line:90%\r\n<b>안녕</b> &amp; 반가워\r\n\r\nNOTE 메모\r\n\r\n00:03.000 --> 00:04.000\r\n두 줄\r\n자막")

    @Test func findsTheCueForATime() {
        #expect(vtt.cues.count == 2)
        #expect(vtt.text(at: 0.9) == nil)
        #expect(vtt.text(at: 1) == "안녕 & 반가워")
        #expect(vtt.text(at: 2.5) == nil)
        #expect(vtt.text(at: 3.5) == "두 줄\n자막")
    }

    @Test func brokenFilesAreJustEmpty() {
        #expect(WebVTT("<html>404</html>").cues.isEmpty)
        #expect(WebVTT("WEBVTT\n\nx --> y\n글").cues.isEmpty)
    }
}
