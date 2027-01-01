import Foundation

enum Links {
    static let site = URL(string: "https://ilog.info")!
    static let terms = site.appending(path: "terms")
    static let privacy = site.appending(path: "privacy")
    static let creatorApply = site.appending(path: "creator-apply")
    static let notices = site.appending(path: "notices")
    static let openCalls = site.appending(path: "events")
    /// 안드로이드에서 산 구독을 관리하는 곳.
    static let playSubscriptions = URL(string: "https://play.google.com/store/account/subscriptions")!
    /// 웹의 `content/contact.ts` 와 같은 주소.
    static let support = URL(string: "mailto:ilogworld@gmail.com")!
    /// 부적절한 광고를 알릴 수 있어야 한다. (App Store 심사 지침 2.5.18)
    static let reportAd = support.appending(queryItems: [URLQueryItem(name: "subject", value: "ilog 앱 광고 신고"), URLQueryItem(name: "body", value: "광고 내용과 본 시각을 적어 주세요.")])

    static func watch(_ id: String) -> URL? { URL(string: "https://ilog.info/watch/\(id)") }
    static func series(_ id: String) -> URL? { URL(string: "https://ilog.info/series/\(id)") }
    static func channel(_ handle: String) -> URL? { URL(string: "https://ilog.info/u/\(handle)") }
}
