import Foundation

extension APIClient {
    /// 조건에 맞는 작품만 모은 목록. 크리에이터별, 좋아요한 작품 목록 API 가 아직 없어 최신 피드를 걸러 쓴다.
    /// 한 번에 다섯 쪽까지만 뒤져 서버와 배터리를 아낀다.
    func scanLatest(after cursor: String?, where matches: @Sendable (FeedItem) -> Bool) async throws -> Page<FeedItem> {
        var cursor = cursor
        for _ in 0..<5 {
            let page = try await send(.feed(.latest, cursor: cursor, limit: 50))
            let found = page.items.filter(matches)
            cursor = page.nextCursor
            if !found.isEmpty || cursor == nil { return Page(items: found, nextCursor: cursor) }
        }
        return Page(items: [], nextCursor: cursor)
    }
}
