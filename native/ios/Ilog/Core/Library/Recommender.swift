import Foundation

struct Recommendation: Hashable, Sendable, Identifiable {
    enum Reason: Hashable, Sendable { case following, favoriteGenre(Genre), sameCreator(String), favoriteFormat(WorkType), fresh, popular }

    /// 화면에서의 자리. 같은 자리에서 다른 회차로 바꿔도 변하지 않는다.
    let id: String
    var item: FeedItem
    let reason: Reason

    init(item: FeedItem, reason: Reason) {
        (id, self.item, self.reason) = (item.id, item, reason)
    }

    /// 왜 이 작품이 나왔는지 알려 준다. 이유를 모르는 추천은 믿기 어렵다.
    var reasonText: String {
        switch reason {
        case .following: "팔로우한 크리에이터"
        case .favoriteGenre(let genre): "좋아하는 \(genre.label)"
        case .sameCreator(let name): "즐겨 본 \(name)의 작품"
        case .favoriteFormat(let type): "자주 보는 \(type.label)"
        case .fresh: "새로 올라온 작품"
        case .popular: "지금 인기"
        }
    }
}

/// 취향을 아는 데 쓰는 것. 모두 이 기기에 있는 기록이고 밖으로 보내지 않는다.
struct Taste: Sendable {
    var following: Set<String> = []
    var likedCreators: Set<String> = []
    var history: [HistoryEntry] = []
    /// 설문에서 고른 장르에 드는 작품과, 고른 형식.
    var genreWorks: [String: Genre] = [:]
    var formats: Set<WorkType> = []
}

/// 인기 순서를 바탕으로 취향을 얹는다. 순수한 계산이라 같은 입력이면 늘 같은 순서가 나온다.
enum Recommender {
    static func rank(_ items: [FeedItem], taste: Taste, now: Date = .now) -> [Recommendation] {
        let watched = Dictionary(taste.history.map { ($0.episodeID, $0) }, uniquingKeysWith: { first, _ in first })
        let enjoyed = Set(taste.history.filter { $0.isCompleted || $0.progress > 0.5 }.compactMap { $0.creator?.handle }).union(taste.likedCreators)
        let formats = items.filter { watched[$0.id].map { $0.isCompleted || $0.progress > 0.5 } ?? false }.map(\.workType)

        var pool = items.enumerated().map { index, item in
            score(item, popularity: 1.5 * (1 - Double(index) / Double(max(items.count, 1))), taste: taste, enjoyed: enjoyed, formats: formats, seen: watched[item.id], now: now)
        }
        // 같은 크리에이터가 잇따라 나오지 않게 하나씩 고른다.
        var result: [Recommendation] = []
        while !pool.isEmpty {
            let previous = result.last?.item.creator.handle
            let best = pool.indices.max { left, right in
                adjusted(pool[left], after: previous) < adjusted(pool[right], after: previous)
            } ?? 0
            let chosen = pool.remove(at: best)
            result.append(Recommendation(item: chosen.item, reason: chosen.reason))
        }
        return result
    }

    private struct Scored { let item: FeedItem; let score: Double; let reason: Recommendation.Reason }

    private static func adjusted(_ scored: Scored, after creator: String?) -> Double {
        scored.score - (scored.item.creator.handle == creator ? 2 : 0)
    }

    private static func score(_ item: FeedItem, popularity: Double, taste: Taste, enjoyed: Set<String>, formats: [WorkType], seen: HistoryEntry?, now: Date) -> Scored {
        var parts: [(Recommendation.Reason, Double)] = [(.popular, popularity)]
        if taste.following.contains(item.creator.handle) { parts.append((.following, 4)) }
        if let genre = taste.genreWorks[item.id] { parts.append((.favoriteGenre(genre), 3.5)) }
        if enjoyed.contains(item.creator.handle) { parts.append((.sameCreator(item.creator.displayName), 2.5)) }
        if taste.formats.contains(item.workType) || (item.isShortForm && taste.formats.contains(.shortForm)) { parts.append((.favoriteFormat(item.workType), 2)) } else if !formats.isEmpty {
            let share = Double(formats.count { $0 == item.workType }) / Double(formats.count)
            if share > 0 { parts.append((.favoriteFormat(item.workType), 2 * share)) }
        }
        if now.timeIntervalSince(item.publishedAt) < 14 * 86_400 { parts.append((.fresh, 1.5)) }

        // 끝까지 본 것은 뒤로 보낸다. 작품이 적을 때도 화면이 비지 않도록 빼지는 않는다.
        let penalty = seen.map { $0.isCompleted ? 6.0 : 1.0 } ?? 0
        let reason = parts.max { $0.1 < $1.1 }?.0 ?? .popular
        return Scored(item: item, score: parts.reduce(0) { $0 + $1.1 } - penalty, reason: reason)
    }
}
