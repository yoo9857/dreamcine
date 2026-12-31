import SwiftUI

struct CommentRow: View {
    let comment: Comment
    let model: CommentsModel
    let canReply: Bool

    @Environment(SessionStore.self) private var session
    @Environment(Router.self) private var router
    @State private var confirmsBlock = false
    @State private var confirmsDelete = false

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            Avatar(url: comment.deleted ? nil : comment.user.avatarUrl, name: comment.deleted ? "" : comment.user.displayName, size: 34)
            VStack(alignment: .leading, spacing: 5) {
                HStack(spacing: 8) {
                    if !comment.deleted { UserName(user: comment.user, font: .subheadline.weight(.semibold)) }
                    Text(comment.isEdited ? "\(Format.relative(comment.createdAt)) (수정됨)" : Format.relative(comment.createdAt))
                        .font(.caption).foregroundStyle(Theme.muted).lineLimit(1)
                }
                Text(comment.body).font(.subheadline).foregroundStyle(comment.deleted ? Theme.muted : Theme.text).textSelection(.enabled)
                if canReply, !comment.deleted {
                    Button("답글") { model.reply(to: comment) }
                        .font(.footnote.weight(.semibold)).foregroundStyle(Theme.muted).frame(minHeight: 32)
                }
            }
            Spacer(minLength: 0)
            if !comment.deleted { menu }
        }
        .blockConfirmation(comment.user, isPresented: $confirmsBlock)
        .confirmationDialog("댓글을 삭제할까요?", isPresented: $confirmsDelete, titleVisibility: .visible) {
            Button("삭제", role: .destructive) {
                Task { await MemberGate(session: session, router: router) { try await model.delete(comment) } }
            }
        }
    }

    private var menu: some View {
        Menu {
            if comment.user.handle == session.me?.handle {
                if comment.isEditable() { Button("수정", systemImage: "pencil") { model.edit(comment) } }
                Button("삭제", systemImage: "trash", role: .destructive) { confirmsDelete = true }
            } else {
                Button("신고", systemImage: "flag") { router.sheet = session.me == nil ? .signIn : .report(.comment(id: comment.id)) }
                Button("\(comment.user.displayName) 차단", systemImage: "hand.raised", role: .destructive) { confirmsBlock = true }
            }
        } label: {
            Image(systemName: "ellipsis").foregroundStyle(Theme.muted).frame(width: 44, height: 34).contentShape(.rect)
        }
        .padding(.trailing, -12)
        .accessibilityLabel("댓글 메뉴")
    }
}
