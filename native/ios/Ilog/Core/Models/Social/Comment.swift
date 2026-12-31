import Foundation

struct Comment: Decodable, Hashable, Sendable, Identifiable {
    let id: String
    let episodeId: String
    var body: String
    let parentId: String?
    let createdAt: Date
    var updatedAt: Date
    let deleted: Bool
    let user: PublicUser
    /// 서버가 스레드마다 앞의 3개만 싣는다. 나머지는 `parentId` 로 따로 받는다.
    var replies: [Comment]?

    static let repliesPreviewLimit = 3
    static let maxLength = 1000
    /// 쓴 지 15분 안에만 고칠 수 있다. (LIMITS.COMMENT_EDIT_WINDOW_MIN)
    static let editWindow: TimeInterval = 15 * 60

    /// 저장 과정의 미세한 시각 차이는 수정으로 보지 않는다.
    var isEdited: Bool { !deleted && updatedAt.timeIntervalSince(createdAt) > 1 }
    func isEditable(now: Date = .now) -> Bool { !deleted && now.timeIntervalSince(createdAt) < Self.editWindow }
}
