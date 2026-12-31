import SwiftUI

/// 메일 확인을 기다리는 화면. 확인하고 앱으로 돌아오면 다시 로그인하지 않아도 들어간다.
struct VerifyMailView: View {
    let account: PendingAccount
    @Environment(\.api) private var api
    @Environment(\.scenePhase) private var scenePhase
    @Environment(SessionStore.self) private var session
    @State private var isMailSent = false
    @State private var hasLeft = false
    @State private var note: String?

    var body: some View {
        ScrollView {
            VStack(spacing: 14) {
                Image(systemName: isMailSent ? "envelope.badge.fill" : "envelope.fill").font(.system(size: 52)).foregroundStyle(Theme.brandBright).padding(.top, 60).accessibilityHidden(true)
                Text(isMailSent ? "메일을 확인해 주세요" : "확인 메일을 보내지 못했어요").font(.title2.bold()).foregroundStyle(Theme.text).accessibilityAddTraits(.isHeader)
                Text(isMailSent ? "\(account.email)로 보낸 메일에서 ‘이메일 인증하기’를 누르고 돌아오면 바로 시작돼요. 안 보이면 스팸함도 봐 주세요." : "계정은 만들어졌어요. 메일을 다시 받으면 이어서 할 수 있어요.")
                    .foregroundStyle(Theme.secondary).multilineTextAlignment(.center)
                AsyncButton { await enter(isAsked: true) } label: { Text("메일에서 확인했어요").frame(maxWidth: .infinity) }
                    .buttonStyle(.primary).padding(.top, 18).accessibilityIdentifier("mail-confirmed")
                AsyncButton("메일 다시 받기", action: resend).buttonStyle(.quiet)
                if let note { Text(note).font(.footnote).foregroundStyle(Theme.secondary).multilineTextAlignment(.center) }
            }
            .padding(24).frame(maxWidth: 480).frame(maxWidth: .infinity)
        }
        .onAppear { isMailSent = account.isMailSent }
        // 메일 앱에 다녀온 뒤에 한 번만 스스로 확인한다. 로그인 시도 횟수에는 제한이 있다.
        .onChange(of: scenePhase) {
            if scenePhase == .background { hasLeft = true }
            if scenePhase == .active, hasLeft { hasLeft = false; Task { await enter(isAsked: false) } }
        }
    }

    private func enter(isAsked: Bool) async {
        do {
            try await session.signIn(identifier: account.email, password: account.password)
        } catch SignInFailure.rejected {
            if isAsked { note = "아직 확인 전이에요. 메일 속 버튼을 먼저 눌러 주세요." }
        } catch {
            if isAsked { note = APIError.from(error)?.userMessage }
        }
    }

    private func resend() async {
        do {
            _ = try await api.send(.resendVerification(email: account.email))
            (isMailSent, note) = (true, "다시 보냈어요.")
        } catch {
            note = APIError.from(error)?.userMessage
        }
    }
}
