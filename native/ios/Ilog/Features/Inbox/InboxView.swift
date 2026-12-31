import SwiftUI

/// 상단 알림 버튼이 여는 화면. 알림과 메시지를 함께 본다.
struct InboxView: View {
    enum Section: String, CaseIterable, Identifiable {
        case notifications, messages
        var id: Self { self }
    }

    @Environment(SessionStore.self) private var session
    @Environment(InboxStore.self) private var inbox
    @Environment(Router.self) private var router
    @State private var section: Section = .notifications

    var body: some View {
        ScrollView {
            if session.me == nil {
                PromptView(symbol: "bell.fill", title: "로그인하면 소식을 받아요", message: "새 댓글과 팔로워, 크리에이터와 나눈 메시지를 여기서 볼 수 있어요.",
                           action: ("로그인", { router.sheet = .signIn })).padding(.top, 80)
            } else {
                VStack(spacing: 16) {
                    ChipBar(values: Section.allCases, selection: $section, label: label)
                    switch section {
                    case .notifications: NotificationList()
                    case .messages: ConversationList()
                    }
                }
                .padding(.vertical, 8)
            }
        }
        .navigationTitle("알림").toolbarTitleDisplayMode(.inline)
    }

    private func label(_ section: Section) -> String {
        switch section {
        case .notifications: "알림"
        case .messages: inbox.unreadMessages > 0 ? "메시지 \(inbox.unreadMessages)" : "메시지"
        }
    }
}
