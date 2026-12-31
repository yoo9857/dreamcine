import Foundation

enum EpisodeStatus: String, OpenEnum, CaseIterable {
    case draft = "DRAFT", scheduled = "SCHEDULED", published = "PUBLISHED", hidden = "HIDDEN", removed = "REMOVED"
    static let fallback = EpisodeStatus.published

    /// 주인이 자기 비공개 영상을 열었을 때 화면에 알린다.
    var notice: String? {
        switch self {
        case .published: nil
        case .draft: "아직 공개하지 않은 영상이에요. 나에게만 보여요."
        case .scheduled: "공개가 예약된 영상이에요. 나에게만 보여요."
        case .hidden: "숨긴 영상이에요. 나에게만 보여요."
        case .removed: "삭제된 영상이에요."
        }
    }
}
