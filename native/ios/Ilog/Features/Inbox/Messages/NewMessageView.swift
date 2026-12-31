import SwiftUI

/// 채널에서 처음 말을 거는 화면. 이미 나눈 대화가 있으면 서버가 그 대화로 이어 준다.
struct NewMessageView: View {
    let recipient: PublicUser
    @Environment(\.api) private var api
    @Environment(Router.self) private var router

    var body: some View {
        ScrollView {
            VStack(spacing: 12) {
                Avatar(url: recipient.avatarUrl, name: recipient.displayName, size: 84)
                UserName(user: recipient, font: .title3.bold())
                Text("\(recipient.displayName)님에게 첫 메시지를 보내 보세요.").font(.subheadline).foregroundStyle(Theme.secondary)
            }
            .padding(.top, 60).frame(maxWidth: .infinity)
        }
        .safeAreaInset(edge: .bottom) {
            MessageComposer { text in
                let started = try await api.send(.startConversation(with: recipient.handle, text: text))
                router.replaceTop(with: .conversation(id: started.conversationId, other: recipient))
            }
        }
        .navigationTitle("새 메시지").toolbarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .tabBar)
    }
}
