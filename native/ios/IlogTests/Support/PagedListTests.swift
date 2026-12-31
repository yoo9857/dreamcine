import Foundation
import Testing
@testable import Ilog

@MainActor
struct PagedListTests {
    struct Row: Identifiable, Decodable, Sendable, Equatable { let id: Int }
    private func page(_ ids: [Int], _ next: String?) -> Page<Row> { Page(items: ids.map(Row.init), nextCursor: next) }

    @Test func overlappingPagesDoNotRepeatItems() async {
        let list = PagedList<Row> { $0 == nil ? self.page([1, 2, 3], "n") : self.page([3, 4], nil) }
        await list.loadIfNeeded()
        await list.loadMore()
        await list.loadMore()
        #expect(list.items.map(\.id) == [1, 2, 3, 4])
    }

    @Test func failedRefreshKeepsWhatIsOnScreen() async {
        var fails = false
        let list = PagedList<Row> { _ in if fails { throw APIError.offline }; return self.page([1], nil) }
        await list.loadIfNeeded()
        fails = true
        await list.reload()
        #expect(list.items.count == 1)
        #expect(list.moreError == .offline)
        #expect(list.phase == .loaded)
    }

    @Test func leavingTheScreenAllowsALaterLoad() async {
        var cancels = true
        let list = PagedList<Row> { _ in if cancels { throw CancellationError() }; return self.page([1], nil) }
        await list.loadIfNeeded()
        #expect(list.phase == .idle)
        cancels = false
        await list.loadIfNeeded()
        #expect(list.items.count == 1)
    }

    @Test func expiredCursorStartsOver() async {
        let expired = APIError.server(ServerFault(status: 400, rawCode: "E_FEED_INVALID_CURSOR", message: ""))
        var firstLoads = 0
        let list = PagedList<Row> { cursor in
            if cursor != nil { throw expired }
            firstLoads += 1
            return self.page([firstLoads], "n")
        }
        await list.loadIfNeeded()
        await list.loadMore()
        #expect(list.items.map(\.id) == [2])
    }
}
