import Foundation
import Testing
@testable import Ilog

struct DecodingTests {
    @Test func realResponsesDecode() throws {
        let feed = try Fixture.decode(Page<FeedItem>.self, "feed")
        #expect(feed.items.count == 2)
        #expect(feed.items.allSatisfy { !$0.creator.handle.isEmpty })
        #expect(feed.nextCursor != nil)

        #expect(try Fixture.decode(Episode.self, "episode").number == 1)
        #expect(try Fixture.decode(SeriesDetail.self, "series").episodes.count == 1)
        #expect(try Fixture.decode(Page<TrendingTag>.self, "trending-tags").items.isEmpty == false)

        let playback = try Fixture.decode(Playback.self, "playback")
        #expect(playback.masterUrl.pathExtension == "m3u8")
        #expect(playback.aspectRatio == 16.0 / 9)

        guard case .user(let user, _) = try #require(try Fixture.decode(Page<SearchResult>.self, "search-user").items.first) else { Issue.record("사용자가 아님"); return }
        #expect(user.handle == "kedrael")
        guard case .series = try #require(try Fixture.decode(Page<SearchResult>.self, "search-series").items.first) else { Issue.record("시리즈가 아님"); return }
    }

    @Test func partnerFilmsOpenOnTheWeb() throws {
        let json = #"{"type":"series","id":"higgsfield:thread","title":"THREAD","slug":"thread","posterUrl":null,"creator":{"handle":"higgsfield","displayName":"Higgsfield","avatarUrl":null}}"#
        let result = try JSONDecoder.ilog.decode(SearchResult.self, from: Data(json.utf8))
        #expect(result.partnerPage?.absoluteString == "https://dreamfixo.com/watch/higgsfield/thread")
        #expect(try Fixture.decode(Page<SearchResult>.self, "search-series").items.first?.partnerPage == nil)
    }

    @Test func newServerValuesDoNotBreakOldApps() throws {
        #expect(try JSONDecoder().decode([AgeRating].self, from: Data(#"["A19","A21"]"#.utf8)) == [.nineteen, .unknown])
        #expect(try JSONDecoder().decode([WorkType].self, from: Data(#"["VR"]"#.utf8)) == [.other])
    }

    @Test func oneBrokenItemDoesNotEmptyTheList() throws {
        let page = try JSONDecoder().decode(Page<TrendingTag>.self, from: Data(#"{"items":[{"name":"a","useCount":1},{"name":2}],"nextCursor":null}"#.utf8))
        #expect(page.items.map(\.name) == ["a"])
    }

    @Test func fullyBrokenListIsAnErrorNotAnEmptyState() {
        #expect(throws: DecodingError.self) { try JSONDecoder().decode(Page<TrendingTag>.self, from: Data(#"{"items":[{"x":1}]}"#.utf8)) }
    }

    @Test func countsAcceptStringsAndNumbers() throws {
        #expect(try JSONDecoder().decode([BigCount].self, from: Data(#"["12",3]"#.utf8)).map(\.value) == [12, 3])
    }
}
