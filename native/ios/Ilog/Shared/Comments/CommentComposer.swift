import SwiftUI

/// 화면 아래에 붙는 댓글 입력창. 키보드가 올라오면 함께 올라온다.
struct CommentComposer: View {
    @Bindable var model: CommentsModel
    @Environment(SessionStore.self) private var session
    @Environment(Router.self) private var router
    @Environment(ActivityLog.self) private var activity
    @FocusState private var isWriting: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let context {
                HStack {
                    Text(context).font(.footnote).foregroundStyle(Theme.secondary)
                    Spacer()
                    Button("취소") { model.cancel(); isWriting = false }.font(.footnote.weight(.semibold)).frame(minHeight: 32)
                }
            }
            HStack(alignment: .bottom, spacing: 10) {
                Avatar(url: session.me?.avatarUrl, name: session.me?.displayName ?? "", size: 34).padding(.bottom, 5)
                TextField(session.me == nil ? "로그인하고 댓글을 남겨 보세요" : "댓글을 입력하세요", text: $model.draft, axis: .vertical)
                    .lineLimit(1...5).focused($isWriting)
                    .padding(.horizontal, 16).padding(.vertical, 11)
                    .background(Color.white.opacity(0.09), in: .rect(cornerRadius: Theme.Radius.large))
                    .accessibilityIdentifier("comment-field")
                if !model.text.isEmpty {
                    AsyncButton(action: submit) {
                        Image(systemName: "arrow.up").font(.headline).foregroundStyle(.white).frame(width: 44, height: 44).background(Theme.brand, in: .circle)
                    }
                    .disabled(model.isTooLong).opacity(model.isTooLong ? 0.4 : 1)
                    .accessibilityLabel("댓글 등록")
                    .transition(.scale.combined(with: .opacity))
                }
            }
            if model.isTooLong { InlineError(message: "\(Comment.maxLength)자까지 쓸 수 있어요. 지금 \(model.text.count)자예요.") }
        }
        .padding(.horizontal, 16).padding(.vertical, 10)
        .frame(maxWidth: 760).frame(maxWidth: .infinity)
        .bottomBar()
        .animation(.snappy(duration: 0.2), value: model.text.isEmpty)
        .onChange(of: isWriting) {
            if isWriting, session.me == nil { isWriting = false; router.sheet = .signIn }
        }
        .onAppear { model.onPosted = { [activity] in activity.record(.commented) } }
        .onChange(of: model.mode) { if model.mode != .new { isWriting = true } }
    }

    private var context: String? {
        switch model.mode {
        case .new: nil
        case .reply(let comment): "\(comment.user.displayName)님에게 답글"
        case .edit: "댓글 수정"
        }
    }

    private func submit() async {
        let done = await MemberGate(session: session, router: router) { try await model.submit() }
        if done { isWriting = false }
    }
}
