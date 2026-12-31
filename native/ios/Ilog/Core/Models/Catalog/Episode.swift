import Foundation

struct Episode: Decodable, Hashable, Sendable, Identifiable {
    let id: String
    let seriesId: String
    let seasonId: String?
    let assetId: String?
    let number: Int
    let title: String
    let description: String?
    let thumbUrl: URL?
    let status: EpisodeStatus
    let ageRating: AgeRating
    let aiDisclosure: String?
    let publishAt: Date?
    let publishedAt: Date?
    let viewCount: BigCount
    let likeCount: Int
    let commentCount: Int
    let createdAt: Date
    let updatedAt: Date
}
