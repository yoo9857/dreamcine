import Foundation
import Testing
@testable import Ilog

struct RecommenderTests {
    private let now = Date(timeIntervalSince1970: 1_800_000_000)

    private func item(_ id: String, by creator: String, type: WorkType = .film, daysOld: Double = 60) -> FeedItem {
        FeedItem(episodeId: id, title: id, thumbUrl: nil, durationSec: 30, ageRating: .all, viewCount: BigCount(0), likeCount: 0,
                 publishedAt: now.addingTimeInterval(-daysOld * 86_400), series: SeriesRef(id: id, title: id, slug: id, workType: type), aspectRatio: nil,
                 creator: PublicUser(handle: creator, displayName: creator, avatarUrl: nil), isLiked: false)
    }

    private func seen(_ id: String, by creator: String, done: Bool = true) -> HistoryEntry {
        HistoryEntry(episodeID: id, title: id, thumbUrl: nil, aspectRatio: nil, creator: PublicUser(handle: creator, displayName: creator, avatarUrl: nil),
                     position: done ? 30 : 10, duration: 30, isCompleted: done, watchedAt: now)
    }

    @Test func newcomersSeePopularOrder() {
        let ranked = Recommender.rank([item("a", by: "x"), item("b", by: "y"), item("c", by: "z")], taste: Taste(), now: now)
        #expect(ranked.map(\.id) == ["a", "b", "c"])
        #expect(ranked.allSatisfy { $0.reason == .popular })
    }

    @Test func followedCreatorsComeFirstWithAReason() {
        let ranked = Recommender.rank([item("a", by: "x"), item("b", by: "friend")], taste: Taste(following: ["friend"]), now: now)
        #expect(ranked.first?.id == "b")
        #expect(ranked.first?.reasonText == "팔로우한 크리에이터")
    }

    @Test func surveyAnswersLeadTheOrder() {
        let items = [item("a", by: "x"), item("b", by: "y", type: .series), item("dragon", by: "z")]
        let ranked = Recommender.rank(items, taste: Taste(genreWorks: ["dragon": .fantasy], formats: [.series]), now: now)
        #expect(ranked.map(\.id) == ["dragon", "b", "a"])
        #expect(ranked.map(\.reasonText) == ["좋아하는 판타지", "자주 보는 시리즈", "지금 인기"])
    }

    @Test func finishedWorksGoLastButStayAvailable() {
        let ranked = Recommender.rank([item("done", by: "x"), item("new", by: "y")], taste: Taste(history: [seen("done", by: "x")]), now: now)
        #expect(ranked.map(\.id) == ["new", "done"])
    }

    @Test func oneCreatorDoesNotFillTheScreen() {
        let items = [item("a1", by: "a"), item("a2", by: "a"), item("b1", by: "b"), item("a3", by: "a")]
        #expect(Recommender.rank(items, taste: Taste(), now: now).prefix(3).map(\.item.creator.handle) == ["a", "b", "a"])
    }

    @Test func everyWorkAppearsExactlyOnce() {
        let items = (0..<40).map { item("\($0)", by: "c\($0 % 5)", type: WorkType.allCases[$0 % 6], daysOld: Double($0)) }
        let taste = Taste(following: ["c1"], likedCreators: ["c2"], history: [seen("3", by: "c3"), seen("4", by: "c4", done: false)])
        let ranked = Recommender.rank(items, taste: taste, now: now)
        #expect(Set(ranked.map(\.id)).count == 40)
        #expect(ranked == Recommender.rank(items, taste: taste, now: now))
    }

    @Test func joiningBonusCountsDaysUpToTheCap() {
        #expect(TierPolicy.joiningPoints(since: now.addingTimeInterval(-10.5 * 86_400), now: now) == 20)
        #expect(TierPolicy.joiningPoints(since: now.addingTimeInterval(86_400), now: now) == 0)
        #expect(TierPolicy.joiningPoints(since: .distantPast, now: now) == 7_300)
    }
}
