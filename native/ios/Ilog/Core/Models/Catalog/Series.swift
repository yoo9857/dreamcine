import Foundation

struct Series: Decodable, Hashable, Sendable, Identifiable {
    let id: String
    let ownerId: String
    let slug: String
    let title: String
    let synopsis: String?
    let workType: WorkType
    let posterUrl: URL?
    let ageRating: AgeRating
    let isCompleted: Bool
    let commentsOff: Bool
    let episodeCount: Int
    let totalViews: BigCount
    let aspectRatio: Double?
    let createdAt: Date
    let updatedAt: Date
}

struct SeriesDetail: Decodable, Hashable, Sendable {
    let series: Series
    let episodes: [Episode]

    func next(after id: String) -> Episode? {
        guard let index = episodes.firstIndex(where: { $0.id == id }) else { return nil }
        return episodes[(index + 1)...].first
    }
}
