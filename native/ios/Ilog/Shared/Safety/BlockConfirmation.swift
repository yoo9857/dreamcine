import SwiftUI

extension View {
    /// 차단은 되돌릴 수 있지만 보이는 것이 바로 달라지므로 한 번 확인한다.
    func blockConfirmation(_ user: PublicUser?, isPresented: Binding<Bool>, onDone: @escaping () -> Void = {}) -> some View {
        modifier(BlockConfirmation(user: user, isPresented: isPresented, onDone: onDone))
    }
}

private struct BlockConfirmation: ViewModifier {
    let user: PublicUser?
    @Binding var isPresented: Bool
    let onDone: () -> Void

    @Environment(SessionStore.self) private var session
    @Environment(EngagementStore.self) private var engagement
    @Environment(Router.self) private var router

    func body(content: Content) -> some View {
        content.confirmationDialog("\(user?.displayName ?? "")님을 차단할까요?", isPresented: $isPresented, titleVisibility: .visible) {
            Button("차단", role: .destructive) {
                guard let user else { return }
                Task {
                    let done = await MemberGate(session: session, router: router) { try await engagement.setBlocked(user.handle, true) }
                    guard done else { return }
                    router.say("차단했어요. 내 정보에서 해제할 수 있어요.")
                    onDone()
                }
            }
        } message: {
            Text("이 사람의 영상과 댓글이 더 이상 보이지 않아요.")
        }
    }
}
