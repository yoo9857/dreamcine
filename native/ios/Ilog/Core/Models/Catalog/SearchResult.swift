import Foundation

enum SearchKind: String, CaseIterable, Sendable, Identifiable {
    case episode, series, user
    var id: String { rawValue }
    var label: String {
        switch self {
        case .episode: "영상"
        case .series: "시리즈"
        case .user: "크리에이터"
        }
    }
}

enum SearchResult: Decodable, Hashable, Sendable, Identifiable {
    struct SeriesHit: Decodable, Hashable, Sendable {
        let id: String
        let title: String
        let posterUrl: URL?
        let creator: PublicUser
    }

    case series(SeriesHit)
    case episode(FeedItem)
    case user(PublicUser, followers: Int)

    var id: String {
        switch self {
        case .series(let hit): "s-\(hit.id)"
        case .episode(let item): "e-\(item.id)"
        case .user(let user, _): "u-\(user.handle)"
        }
    }

    /// 제휴사(Higgsfield) 작품은 DB 가 아니라 웹 코드에 있어 앱용 재생 API 가 없다. 웹 페이지로 연다.
    /// 정본: apps/web/src/content/higgsfield.ts
    var partnerPage: URL? {
        let path: String? = switch self {
        case .episode(let item) where item.id.hasPrefix("higgsfield/"): "watch/\(item.id)"
        case .series(let hit) where hit.id.hasPrefix("higgsfield:"): "watch/higgsfield/\(hit.id.dropFirst("higgsfield:".count))"
        case .user(let user, _) where user.handle == "higgsfield": "u/higgsfield"
        default: nil
        }
        return path.flatMap { URL(string: "https://dreamfixo.com/\($0)") }
    }

    private enum CodingKeys: String, CodingKey { case type, episode, followerCount }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        switch try container.decode(String.self, forKey: .type) {
        case "series": self = .series(try SeriesHit(from: decoder))
        case "episode": self = .episode(try container.decode(FeedItem.self, forKey: .episode))
        case "user": self = .user(try PublicUser(from: decoder), followers: try container.decode(Int.self, forKey: .followerCount))
        case let other: throw DecodingError.dataCorruptedError(forKey: .type, in: container, debugDescription: "모르는 결과 \(other)")
        }
    }
}
