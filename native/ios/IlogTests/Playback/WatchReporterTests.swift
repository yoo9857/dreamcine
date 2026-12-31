import Foundation
import Testing
@testable import Ilog

@MainActor
struct WatchReporterTests {
    private func make(_ record: @escaping (WatchReporter.Watched) -> Void) -> (WatchReporter, StubServer) {
        let server = StubServer { _ in .json("{}") }
        return (WatchReporter(episodeID: "e", api: server.client(), isSignedIn: { true }, onWatched: record), server)
    }

    @Test func preloadingIsNotWatching() async throws {
        var seen: [WatchReporter.Watched] = []
        let (reporter, server) = make { seen.append($0) }
        reporter.tick(at: 7, of: 30, isPlaying: false)
        reporter.save(at: 7, of: 30)
        try await Task.sleep(for: .milliseconds(50))
        #expect(seen.isEmpty)
        #expect(server.requests.isEmpty)
    }

    @Test func leavingEarlyStillSavesThePlace() {
        var seen: [WatchReporter.Watched] = []
        let (reporter, _) = make { seen.append($0) }
        reporter.tick(at: 7, of: 30, isPlaying: true)
        reporter.save(at: 9.4, of: 30)
        #expect(seen == [.init(position: 9, duration: 30, isCompleted: false)])
    }

    @Test func silentPreviewsLeaveNoTrace() {
        var seen: [WatchReporter.Watched] = []
        let (reporter, _) = make { seen.append($0) }
        reporter.isPaused = true
        for second in 0..<40 { reporter.tick(at: Double(second), of: 40, isPlaying: true) }
        reporter.save(at: 40, of: 40)
        reporter.finish(duration: 40)
        #expect(seen.isEmpty)
        reporter.isPaused = false
        reporter.tick(at: 41, of: 60, isPlaying: true)
        reporter.save(at: 42, of: 60)
        #expect(seen.count == 1)
    }
}
