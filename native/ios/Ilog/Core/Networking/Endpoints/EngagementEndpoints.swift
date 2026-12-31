import Foundation

// MARK: 반응

private struct ProgressBody: Encodable { let positionSec: Int; let completed: Bool }

private struct CommentBody: Encodable { let body: String; let parentId: String? }

private struct ReportBody: Encodable { let target, targetId, reason: String; let detail: String? }

extension Endpoint where Response == SocialResult {
    static func like(_ episodeID: String, on: Bool) -> Self {
        Endpoint(method: on ? .put : .delete, path: ["episodes", episodeID, "likes"])
    }

    static func follow(_ handle: String, on: Bool) -> Self {
        Endpoint(method: on ? .put : .delete, path: ["users", handle, "follow"])
    }

    static func block(_ handle: String, on: Bool) -> Self {
        Endpoint(method: on ? .put : .delete, path: ["users", handle, "block"])
    }
}

extension Endpoint where Response == Page<Comment> {
    static func comments(episode id: String, parent: String? = nil, cursor: String?, limit: Int = 20) -> Self {
        let parentItem = parent.map { [URLQueryItem(name: "parentId", value: $0)] } ?? []
        return Endpoint(path: ["episodes", id, "comments"], query: parentItem + paging(cursor, limit: limit))
    }
}

extension Endpoint where Response == Comment {
    static func editComment(_ id: String, text: String) -> Self {
        Endpoint(method: .patch, path: ["comments", id], body: .json(["body": text]))
    }

    static func postComment(_ text: String, episode id: String, parent: String?) -> Self {
        Endpoint(method: .post, path: ["episodes", id, "comments"], body: .json(CommentBody(body: text, parentId: parent)))
    }
}

extension Endpoint where Response == Page<AppNotification> {
    static func notifications(cursor: String?) -> Self { Endpoint(path: ["notifications"], query: paging(cursor)) }
}

extension Endpoint where Response == NoContent {
    static func saveProgress(_ episodeID: String, seconds: Int, completed: Bool) -> Self {
        Endpoint(method: .post, path: ["episodes", episodeID, "progress"], body: .json(ProgressBody(positionSec: max(0, seconds), completed: completed)))
    }

    static func countView(_ episodeID: String) -> Self {
        Endpoint(method: .post, path: ["episodes", episodeID, "views"])
    }

    static func confirmAge(_ episodeID: String) -> Self {
        Endpoint(method: .post, path: ["episodes", episodeID, "age-confirm"], body: .json(["confirmed": true]))
    }

    static func deleteComment(_ id: String) -> Self { Endpoint(method: .delete, path: ["comments", id]) }

    static func report(_ target: ReportTarget, reason: ReportReason, detail: String?) -> Self {
        Endpoint(method: .post, path: ["reports"], body: .json(ReportBody(target: target.kind, targetId: target.id, reason: reason.rawValue, detail: detail)))
    }

    static func markRead(_ ids: [String]) -> Self {
        Endpoint(method: .post, path: ["notifications", "read"], body: .json(["ids": ids]))
    }
}
