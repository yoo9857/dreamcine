import Foundation

extension APIClient {
    /// 고른 장르에 해당하는 작품을 찾는다. 태그 하나가 실패해도 나머지로 추천한다.
    func works(in genres: Set<Genre>) async -> [String: Genre] {
        await withTaskGroup(of: (Genre, [String]).self) { group in
            for genre in genres {
                for tag in genre.tags {
                    group.addTask { (genre, (try? await self.send(.tag(tag, cursor: nil)).items.map(\.id)) ?? []) }
                }
            }
            var found: [String: Genre] = [:]
            for await (genre, ids) in group { for id in ids where found[id] == nil || genre.rawValue < found[id]!.rawValue { found[id] = genre } }
            return found
        }
    }
}
