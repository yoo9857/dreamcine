import Foundation

/// 화면에 들어가기 전에 이미 아는 것을 함께 넘겨, 새 화면이 빈 채로 뜨지 않게 한다.
struct EpisodeRef: Hashable, Sendable {
    let id: String
    var title: String?
    var thumbUrl: URL?
    var aspectRatio: Double?
    var creator: PublicUser?
    /// 눌린 카드의 이름. 그 자리에서 화면이 커지며 열린다. 같은 영상이 두 곳에 보여도 섞이지 않는다.
    var origin: String?

    init(id: String, title: String? = nil, thumbUrl: URL? = nil, aspectRatio: Double? = nil, creator: PublicUser? = nil, origin: String? = nil) {
        (self.id, self.title, self.thumbUrl, self.aspectRatio, self.creator, self.origin) = (id, title, thumbUrl, aspectRatio, creator, origin)
    }

    init(_ item: FeedItem, from place: String? = nil) {
        self.init(id: item.episodeId, title: item.title, thumbUrl: item.thumbUrl, aspectRatio: item.aspectRatio, creator: item.creator, origin: place.map { "\($0)-\(item.id)" })
    }

    init(_ entry: HistoryEntry, from place: String) {
        self.init(id: entry.episodeID, title: entry.title, thumbUrl: entry.thumbUrl, aspectRatio: entry.aspectRatio, creator: entry.creator, origin: "\(place)-\(entry.id)")
    }
}

enum Route: Hashable, Sendable {
    case watch(EpisodeRef)
    case series(id: String, title: String?, creator: PublicUser?)
    case creator(PublicUser)
    case tag(String)
    // 상단 막대에서 여는 화면
    case search
    case inbox
    case conversation(id: String, other: PublicUser)
    case newMessage(to: PublicUser)
    case library
    case settings
    case alertSettings
    case viewingSettings
    case studio
    case tierPage
    case tierGuide
    case pointHistory

    private static let siteHosts: Set<String> = ["dreamfixo.com", "www.dreamfixo.com"]

    /// `ilog://watch/<id>`, `https://dreamfixo.com/series/<id>`를 화면으로 바꾼다.
    init?(url: URL) {
        var parts = url.pathComponents.filter { $0 != "/" }
        switch url.scheme {
        case "ilog": if let host = url.host() { parts.insert(host, at: 0) }
        case "https" where Self.siteHosts.contains(url.host() ?? ""): break
        default: return nil
        }
        if url.scheme == "ilog", parts == ["inbox"] { self = .inbox; return }
        guard parts.count == 2, !parts[1].isEmpty else { return nil }
        switch parts[0] {
        case "watch": self = .watch(EpisodeRef(id: parts[1]))
        case "series": self = .series(id: parts[1], title: nil, creator: nil)
        case "tags": self = .tag(parts[1])
        default: return nil
        }
    }
}

/// 아래쪽 탭. 홈이 가운데에 있다.
enum AppTab: Hashable, Sendable { case recommend, quickWatch, home, bonus, profile }
