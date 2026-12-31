import Foundation
import Testing
@testable import Ilog

struct RowPlannerTests {
    private func item(_ id: Int, short: Bool = false) -> FeedItem {
        FeedItem(episodeId: "\(id)", title: "\(id)", thumbUrl: nil, durationSec: 30, ageRating: .all, viewCount: BigCount(0), likeCount: 0, publishedAt: .now,
                 series: SeriesRef(id: "s", title: "s", slug: "s", workType: .film), aspectRatio: short ? 0.5625 : 1.7778,
                 creator: PublicUser(handle: "h", displayName: "h", avatarUrl: nil), isLiked: false)
    }
    private func sizes(_ rows: [QuickRow]) -> [Int] { rows.map(\.items.count) }

    @Test func rowsFollowOneTwoTwoOne() {
        let rows = RowPlanner.rows((0..<12).map { item($0) }, pattern: RowPlanner.pattern(isWide: false), keepsOrder: false)
        #expect(sizes(rows) == [1, 2, 2, 1, 1, 2, 2, 1])
    }

    @Test func shortsArePairedAndWideWorksStandAlone() {
        let items = [item(0, short: true), item(1), item(2), item(3, short: true), item(4)]
        let rows = RowPlanner.rows(items, pattern: [1, 2, 2, 1], keepsOrder: false)
        #expect(rows[0].items.map(\.id) == ["1"])
        #expect(rows[1].items.map(\.id) == ["0", "3"])
        #expect(rows[1].isPortrait)
    }

    @Test func rankingKeepsItsOrder() {
        let items = [item(0, short: true), item(1), item(2, short: true), item(3), item(4), item(5)]
        let rows = RowPlanner.rows(items, pattern: [1, 2, 2, 1], keepsOrder: true)
        #expect(rows.flatMap(\.items).map(\.id) == ["0", "1", "2", "3", "4", "5"])
        #expect(sizes(rows) == [1, 2, 2, 1])
    }

    @Test func nothingIsLostOrRepeated() {
        for count in 0...25 {
            let items = (0..<count).map { item($0, short: $0 % 3 == 0) }
            let ids = RowPlanner.rows(items, pattern: [1, 2, 2, 1], keepsOrder: false).flatMap(\.items).map(\.id)
            #expect(ids.count == count && Set(ids).count == count)
        }
    }
}
