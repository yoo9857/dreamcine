import Foundation
import Testing
@testable import Ilog

@MainActor
struct PlayerPoolTests {
    nonisolated private static let playback = #"{"episodeId":"e","masterUrl":"https://ilog.test/x.m3u8","durationSec":30,"startAtSec":0,"renditions":[]}"#

    private func pool(_ server: StubServer) -> PlayerPool {
        let api = server.client()
        let history = WatchHistory(directory: .temporaryDirectory.appending(path: UUID().uuidString))
        return PlayerPool(api: api, session: SessionStore(api: api, vault: MemoryVault()), history: history, activity: ActivityLog(directory: .temporaryDirectory, isEnabled: { false }), connectivity: Connectivity(),
                          rewards: RewardsStore(api: api), downloads: DownloadStore(directory: .temporaryDirectory.appending(path: UUID().uuidString)))
    }

    @Test func preparedPlayerIsHandedOverOnce() async {
        let pool = pool(StubServer { _ in .json(Self.playback) })
        let ref = EpisodeRef(id: "e", title: "제목")
        await pool.prepare(ref)
        let first = pool.player(for: ref) { ref }
        #expect(first.phase == .ready)
        #expect(!first.isPlaying)
        #expect(pool.player(for: ref) { ref } !== first)
    }

    @Test func hintedWorkDoesNotAskAgainWhenOpened() async {
        let server = StubServer { _ in .json(Self.playback) }
        let pool = pool(server)
        await pool.hint("e")
        await pool.hint("e")
        await pool.start(pool.player(for: EpisodeRef(id: "e")) { EpisodeRef(id: "e") }, title: "")
        #expect(server.requests.filter { $0.path.hasSuffix("/playback") }.count == 1)
    }

    @Test func adoptedPreviewBecomesARealWatch() {
        let pool = pool(StubServer { _ in .json(Self.playback) })
        let ref = EpisodeRef(id: "e")
        let preview = pool.preview(for: ref)
        #expect(preview.isPreview && preview.isMuted)
        pool.adopt(preview)
        let player = pool.player(for: ref) { ref }
        #expect(player === preview)
        #expect(!player.isPreview && !player.isMuted && !player.isLooping)
    }
}
