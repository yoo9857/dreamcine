import SwiftUI

struct CommentList: View {
    let model: CommentsModel
    var isClosed = false
    @Environment(EngagementStore.self) private var engagement
    @Environment(Router.self) private var router

    var body: some View {
        LazyVStack(alignment: .leading, spacing: 22) {
            PagedContent(list: model.list) {
                ForEach(model.list.items.filter(isVisible)) { comment in
                    thread(comment).task { await model.list.loadMore(near: comment) }
                }
            } skeleton: {
                RowSkeleton(leading: .init(width: 34, height: 34), radius: 17, count: 3)
            } empty: {
                VStack(spacing: 6) {
                    Text(isClosed ? "댓글이 닫혀 있어요" : "아직 댓글이 없어요").font(.headline).foregroundStyle(Theme.text)
                    if !isClosed { Text("이 작품의 첫 감상을 남겨 보세요.").font(.subheadline).foregroundStyle(Theme.muted) }
                }
            }
        }
        .task { await model.list.loadIfNeeded() }
    }

    private func isVisible(_ comment: Comment) -> Bool { !engagement.blocked.contains(comment.user.handle) }

    private func thread(_ comment: Comment) -> some View {
        VStack(alignment: .leading, spacing: 16) {
            CommentRow(comment: comment, model: model, canReply: !isClosed)
            let replies = (comment.replies ?? []).filter(isVisible)
            if !replies.isEmpty {
                VStack(alignment: .leading, spacing: 16) {
                    ForEach(replies) { CommentRow(comment: $0, model: model, canReply: false) }
                    if model.hasMoreReplies(comment) {
                        AsyncButton("답글 더 보기") {
                            do { try await model.expand(comment) } catch { router.say(error) }
                        }
                        .font(.footnote.weight(.semibold)).foregroundStyle(Theme.brandBright).frame(minHeight: 44)
                    }
                }
                .padding(.leading, 46)
            }
        }
    }
}
