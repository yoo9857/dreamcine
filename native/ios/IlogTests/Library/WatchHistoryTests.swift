import Foundation
import Testing
@testable import Ilog

@MainActor
struct WatchHistoryTests {
    private let folder = URL.temporaryDirectory.appending(path: UUID().uuidString)
    private func entry(_ id: String, at position: Int, done: Bool = false) -> HistoryEntry {
        HistoryEntry(episodeID: id, title: id, thumbUrl: nil, aspectRatio: nil, creator: nil, position: position, duration: 100, isCompleted: done, watchedAt: .now)
    }

    @Test func latestComesFirstWithoutDuplicates() {
        let history = WatchHistory(directory: folder)
        ["a", "b", "a"].enumerated().forEach { history.record(entry($1, at: 10 + $0)) }
        #expect(history.entries.map(\.id) == ["a", "b"])
        #expect(history.entry(for: "a")?.position == 12)
    }

    @Test func onlyUnfinishedWorksAreResumable() {
        let history = WatchHistory(directory: folder)
        history.record(entry("started", at: 40))
        history.record(entry("glanced", at: 1))
        history.record(entry("almost", at: 97))
        history.record(entry("done", at: 100, done: true))
        #expect(history.resumable.map(\.id) == ["started"])
    }

    @Test func eachAccountKeepsItsOwnHistory() async {
        let history = WatchHistory(directory: folder)
        await history.switchUser(to: "kim")
        history.record(entry("secret", at: 20))
        await history.switchUser(to: "lee")
        #expect(history.entries.isEmpty)
        await history.switchUser(to: "kim")
        #expect(history.entries.map(\.id) == ["secret"])
    }

    @Test func oldRecordsAreDropped() {
        let history = WatchHistory(directory: folder)
        for index in 0..<(WatchHistory.limit + 5) { history.record(entry("\(index)", at: 10)) }
        #expect(history.entries.count == WatchHistory.limit)
    }
}
