import Foundation

/// 한 줄에 놓이는 카드들.
struct QuickRow: Hashable, Identifiable {
    let items: [FeedItem]
    var id: String { items.map(\.id).joined(separator: "+") }
    /// 세로 작품끼리 모인 줄만 9:16 으로 크게 보여 준다.
    var isPortrait: Bool { items.allSatisfy(\.isShortForm) }
}

/// 1 / 2 / 2 / 1 로 되풀이되는 편집 구도. 크기가 바뀌며 이어져 같은 카드가 줄줄이 늘어선 느낌이 없다.
enum RowPlanner {
    /// 휴대폰은 1/2/2/1, 넓은 화면은 2/3/3/2.
    static func pattern(isWide: Bool) -> [Int] { isWide ? [2, 3, 3, 2] : [1, 2, 2, 1] }

    /// 여러 개를 놓는 줄에는 세로 숏폼을 먼저 모은다. `keepsOrder` 면(순위를 보여 줄 때) 차례를 바꾸지 않는다.
    static func rows(_ items: [FeedItem], pattern: [Int], keepsOrder: Bool) -> [QuickRow] {
        var rest = items
        var rows: [QuickRow] = []
        while !rest.isEmpty {
            let size = min(pattern[rows.count % pattern.count], rest.count)
            let picks = keepsOrder ? Array(0..<size) : picks(from: rest, size: size, isGroup: pattern[rows.count % pattern.count] > 1)
            rows.append(QuickRow(items: picks.map { rest[$0] }))
            for index in picks.sorted(by: >) { rest.remove(at: index) }
        }
        return rows
    }

    /// 너무 뒤에서 끌어오면 최신순이라는 말이 무색해지므로 앞의 몇 개 안에서만 고른다.
    private static let reach = 6

    private static func picks(from rest: [FeedItem], size: Int, isGroup: Bool) -> [Int] {
        let near = Array(rest.indices.prefix(max(reach, size)))
        let shorts = near.filter { rest[$0].isShortForm }
        if isGroup {
            if shorts.count >= size { return Array(shorts.prefix(size)) }
            return Array(near.prefix(size))
        }
        // 한 칸짜리 줄에는 가로 작품이 어울린다.
        return [near.first { !rest[$0].isShortForm } ?? 0]
    }
}
