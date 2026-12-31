import Foundation

struct SeriesRef: Codable, Hashable, Sendable {
    let id: String
    let title: String
    let slug: String
    /// 서버의 옛 캐시 항목에는 없을 수 있다.
    let workType: WorkType?
}

struct FeedItem: Codable, Hashable, Sendable, Identifiable {
    let episodeId: String
    let title: String
    let thumbUrl: URL?
    let durationSec: Int?
    let ageRating: AgeRating
    let viewCount: BigCount
    let likeCount: Int
    let publishedAt: Date
    let series: SeriesRef
    let aspectRatio: Double?
    let creator: PublicUser
    let isLiked: Bool

    /// 같은 시리즈의 다른 회차로 바꾼 것. 시리즈, 크리에이터, 화면비는 그대로다.
    func replaced(by episode: Episode, poster: URL?) -> FeedItem {
        FeedItem(episodeId: episode.id, title: episode.title, thumbUrl: episode.thumbUrl ?? poster ?? thumbUrl, durationSec: nil, ageRating: episode.ageRating,
                 viewCount: episode.viewCount, likeCount: episode.likeCount, publishedAt: episode.publishedAt ?? publishedAt, series: series, aspectRatio: aspectRatio,
                 creator: creator, isLiked: false)
    }

    var id: String { episodeId }
    var workType: WorkType { series.workType ?? .series }
    /// 숏폼 판정은 웹의 `rules/work-format.ts` 와 같다. 길이는 보지 않는다.
    var isShortForm: Bool { workType == .shortForm || (aspectRatio ?? 1) < 1 }
}
