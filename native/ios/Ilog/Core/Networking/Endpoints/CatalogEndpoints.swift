import Foundation

/// 앱이 쓰는 서버 계약의 전부. 정본은 저장소 루트의 `openapi.json` 과 `packages/core/src/schemas` 다.
enum FeedKind: String, CaseIterable, Sendable, Identifiable {
    case popular, latest, following
    var id: String { rawValue }
    var label: String {
        switch self {
        case .popular: "인기"
        case .latest: "최신"
        case .following: "팔로잉"
        }
    }
}

func paging(_ cursor: String?, limit: Int = 20) -> [URLQueryItem] {
    var items = [URLQueryItem(name: "limit", value: String(limit))]
    if let cursor { items.append(URLQueryItem(name: "cursor", value: cursor)) }
    return items
}

// MARK: 카탈로그

extension Endpoint where Response == Page<FeedItem> {
    static func feed(_ kind: FeedKind, cursor: String?, limit: Int = 20) -> Self {
        Endpoint(path: ["feed"], query: [URLQueryItem(name: "type", value: kind.rawValue)] + paging(cursor, limit: limit))
    }

    static func tag(_ name: String, cursor: String?) -> Self {
        Endpoint(path: ["tags", name, "episodes"], query: paging(cursor))
    }
}

extension Endpoint where Response == Page<SearchResult> {
    static func search(_ text: String, kind: SearchKind, cursor: String?) -> Self {
        Endpoint(path: ["search"], query: [URLQueryItem(name: "q", value: text), URLQueryItem(name: "type", value: kind.rawValue)] + paging(cursor))
    }
}

extension Endpoint where Response == Page<TrendingTag> {
    static var trendingTags: Self { Endpoint(path: ["tags", "trending"]) }
}

extension Endpoint where Response == SeriesDetail {
    static func series(_ id: String) -> Self { Endpoint(path: ["series", id]) }
}

extension Endpoint where Response == Episode {
    static func episode(_ id: String) -> Self { Endpoint(path: ["episodes", id]) }
}

extension Endpoint where Response == Playback {
    static func playback(_ episodeID: String) -> Self { Endpoint(path: ["episodes", episodeID, "playback"]) }
}
