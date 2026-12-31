import Foundation
import Testing
@testable import Ilog

/// 추천 화면 한 자리에서 회차를 바꾸는 규칙.
@MainActor
struct RecommendModelTests {
    nonisolated private static func episode(_ number: Int, rating: String = "ALL") -> String {
        #"{"id":"e\#(number)","seriesId":"s1","seasonId":null,"assetId":"a","number":\#(number),"title":"\#(number)화 제목","description":null,"status":"PUBLISHED","ageRating":"\#(rating)","aiDisclosure":null,"publishAt":null,"publishedAt":"2026-12-30T00:00:00.000Z","viewCount":"0","likeCount":\#(number),"commentCount":0,"createdAt":"2026-12-30T00:00:00.000Z","updatedAt":"2026-12-30T00:00:00.000Z"}"#
    }
    nonisolated private static let series = #"{"series":{"id":"s1","ownerId":"u","slug":"s","title":"시리즈","synopsis":null,"workType":"SERIES","ageRating":"ALL","isCompleted":false,"commentsOff":false,"episodeCount":3,"totalViews":"0","aspectRatio":0.5625,"createdAt":"2026-12-30T00:00:00.000Z","updatedAt":"2026-12-30T00:00:00.000Z"},"episodes":[\#(episode(1)),\#(episode(2)),\#(episode(3, rating: "A19"))]}"#
    nonisolated private static let feed = #"{"items":[{"episodeId":"e1","title":"1화 제목","thumbUrl":null,"durationSec":30,"ageRating":"ALL","viewCount":"0","likeCount":1,"publishedAt":"2026-12-30T00:00:00.000Z","series":{"id":"s1","title":"시리즈","slug":"s","workType":"SERIES"},"aspectRatio":0.5625,"creator":{"handle":"kim","displayName":"김감독","avatarUrl":null},"isLiked":true}],"nextCursor":null}"#

    private func model() async -> RecommendModel {
        let server = StubServer { request in
            if request.path.hasSuffix("/series/s1") { return .json(Self.series) }
            if request.path.hasSuffix("/playback") { return .json(#"{"episodeId":"e","masterUrl":"https://ilog.test/x.m3u8","durationSec":30,"startAtSec":0,"renditions":[]}"#) }
            return .json(Self.feed)
        }
        let api = server.client()
        let defaults = UserDefaults(suiteName: UUID().uuidString)!
        let history = WatchHistory(directory: .temporaryDirectory.appending(path: UUID().uuidString))
        let activity = ActivityLog(directory: .temporaryDirectory, isEnabled: { false })
        let pool = PlayerPool(api: api, session: SessionStore(api: api, vault: MemoryVault()), history: history, activity: activity, connectivity: Connectivity(), rewards: RewardsStore(api: api), downloads: DownloadStore(directory: .temporaryDirectory.appending(path: UUID().uuidString)))
        let engagement = EngagementStore(api: api, preferences: Preferences(defaults: defaults), defaults: defaults)
        let model = RecommendModel(mode: .following, owner: UUID().uuidString, api: api, engagement: engagement, history: history, pool: pool, allows: { $0 == .all })
        await model.start()
        for _ in 0..<100 where model.seriesDetails.isEmpty { try? await Task.sleep(for: .milliseconds(10)) }
        return model
    }

    @Test func pickingAnEpisodeKeepsThePlaceOnScreen() async throws {
        let model = await model()
        let before = try #require(model.players["e1"])
        let second = try #require(model.seriesDetails["s1"]?.episodes[1])
        model.play(second, in: "e1")
        #expect(model.entries.map(\.id) == ["e1"])
        #expect(model.entries.first?.item.id == "e2")
        #expect(model.entries.first?.item.creator.handle == "kim")
        #expect(model.players["e1"]?.episodeID == "e2")
        #expect(model.players["e1"] !== before)
    }

    @Test func endingMovesToTheNextEpisodeAndStopsAtTheLastAllowedOne() async throws {
        let model = await model()
        #expect(model.players["e1"]?.isLooping == false)
        model.advance("e1")
        #expect(model.entries.first?.item.id == "e2")
        // 3화는 고른 관람 연령보다 높아 목록에도, 다음 화에도 나오지 않는다.
        #expect(model.episodes(of: model.entries[0].item)?.episodes.map(\.number) == [1, 2])
        #expect(model.players["e1"]?.isLooping == true)
        model.advance("e1")
        #expect(model.entries.first?.item.id == "e2")
    }
}
