import Foundation
import Observation

/// 댓글 목록과 입력창이 함께 보는 상태.
@MainActor @Observable
final class CommentsModel {
    enum Mode: Equatable { case new, reply(to: Comment), edit(Comment) }

    let episodeID: String
    let list: PagedList<Comment>
    var draft = ""
    private(set) var mode: Mode = .new
    private(set) var expanded: Set<String> = []
    @ObservationIgnored var onPosted: () -> Void = {}
    private let api: APIClient

    init(episodeID: String, api: APIClient) {
        self.episodeID = episodeID
        self.api = api
        list = PagedList { try await api.send(.comments(episode: episodeID, cursor: $0)) }
    }

    var text: String { draft.trimmingCharacters(in: .whitespacesAndNewlines) }
    var isTooLong: Bool { text.count > Comment.maxLength }

    func reply(to comment: Comment) { mode = .reply(to: comment); draft = "" }
    func edit(_ comment: Comment) { mode = .edit(comment); draft = comment.body }
    func cancel() { mode = .new; draft = "" }

    /// 성공해야 입력을 지운다. 실패하면 쓴 글이 그대로 남는다.
    func submit() async throws {
        switch mode {
        case .new:
            list.insert(try await api.send(.postComment(text, episode: episodeID, parent: nil)))
            onPosted()
        case .reply(let parent):
            let created = try await api.send(.postComment(text, episode: episodeID, parent: parent.id))
            list.update(id: parent.id) { $0.replies = ($0.replies ?? []) + [created] }
            onPosted()
        case .edit(let comment):
            let saved = try await api.send(.editComment(comment.id, text: text))
            change(comment) { $0.body = saved.body; $0.updatedAt = saved.updatedAt }
        }
        cancel()
    }

    func delete(_ comment: Comment) async throws {
        _ = try await api.send(.deleteComment(comment.id))
        if let parent = comment.parentId {
            list.update(id: parent) { $0.replies?.removeAll { $0.id == comment.id } }
        } else {
            list.remove(id: comment.id)
        }
    }

    func hasMoreReplies(_ comment: Comment) -> Bool {
        comment.replies?.count == Comment.repliesPreviewLimit && !expanded.contains(comment.id)
    }

    func expand(_ comment: Comment) async throws {
        var replies: [Comment] = []
        var cursor: String?
        repeat {
            let page = try await api.send(.comments(episode: episodeID, parent: comment.id, cursor: cursor, limit: 50))
            replies += page.items
            cursor = page.nextCursor
        } while cursor != nil && replies.count < 500
        list.update(id: comment.id) { $0.replies = replies }
        expanded.insert(comment.id)
    }

    private func change(_ comment: Comment, _ edit: (inout Comment) -> Void) {
        guard let parent = comment.parentId else { list.update(id: comment.id, edit); return }
        list.update(id: parent) { thread in
            if let index = thread.replies?.firstIndex(where: { $0.id == comment.id }) { edit(&thread.replies![index]) }
        }
    }
}
