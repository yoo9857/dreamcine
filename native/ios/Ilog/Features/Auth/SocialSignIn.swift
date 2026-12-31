import AuthenticationServices
import SwiftUI

/// Apple 이 확인했지만 아직 ilog 회원이 아닌 사람.
struct AppleNewcomer: Identifiable, Hashable {
    let id = UUID()
    let email: String
    let credential: AppleCredential

    static func == (left: Self, right: Self) -> Bool { left.id == right.id }
    func hash(into hasher: inout Hasher) { hasher.combine(id) }
}

/// 비밀번호 없이 들어오는 길. 서버가 켜 둔 공급자만 보인다.
struct SocialSignIn: View {
    let onNewcomer: (AppleNewcomer) -> Void
    let onError: (String?) -> Void

    @Environment(\.api) private var api
    @Environment(SessionStore.self) private var session
    @State private var providers: [String] = []
    @State private var nonce = ""
    @State private var isWorking = false

    var body: some View {
        VStack(spacing: 18) {
            if providers.contains("apple") {
                appleButton.frame(height: 54).clipShape(.capsule)
                    .overlay { if isWorking { ProgressView().tint(.black).frame(maxWidth: .infinity, maxHeight: .infinity).background(.white, in: .capsule) } }
                    .disabled(isWorking).accessibilityIdentifier("apple-signin")
                HStack(spacing: 14) {
                    line
                    Text("또는 이메일로").font(.footnote).foregroundStyle(Theme.muted).fixedSize()
                    line
                }
            }
        }
        .animation(.easeOut(duration: 0.2), value: providers)
        .task { providers = (try? await api.send(.socialProviders).providers) ?? Self.fallback }
    }

    /// 서버에 아직 없는 동안에도 개발 중에는 버튼을 보며 다듬을 수 있게 한다. 출시 빌드에서는 숨긴다.
    private static let fallback: [String] = {
        #if DEBUG
        ["apple"]
        #else
        []
        #endif
    }()

    @ViewBuilder private var appleButton: some View {
        #if DEBUG
        // Apple 의 창은 자동 테스트로 누를 수 없다. 화면 테스트에서만 그 결과를 받은 것으로 친다.
        if ProcessInfo.processInfo.environment["ILOG_FAKE_APPLE"] != nil {
            Button("Apple로 계속하기") { Task { await signIn(AppleCredential(identityToken: "fake", authorizationCode: nil, nonce: AppleCredential.makeNonce(), name: "김관객")) } }
                .foregroundStyle(.black).frame(maxWidth: .infinity, maxHeight: .infinity).background(.white)
        } else {
            realAppleButton
        }
        #else
        realAppleButton
        #endif
    }

    private var realAppleButton: some View {
        SignInWithAppleButton(.continue, onRequest: prepare, onCompletion: finish).signInWithAppleButtonStyle(.white)
    }

    private var line: some View { Color.white.opacity(0.16).frame(height: 1) }

    private func prepare(_ request: ASAuthorizationAppleIDRequest) {
        onError(nil)
        nonce = AppleCredential.makeNonce()
        request.requestedScopes = [.fullName, .email]
        request.nonce = AppleCredential.hash(nonce)
    }

    private func finish(_ result: Result<ASAuthorization, any Error>) {
        switch result {
        case .success(let authorization):
            guard let apple = authorization.credential as? ASAuthorizationAppleIDCredential, let token = apple.identityToken.flatMap({ String(data: $0, encoding: .utf8) }) else {
                onError("Apple에서 정보를 받지 못했어요. 다시 시도해 주세요.")
                return
            }
            let name = apple.fullName.map { PersonNameComponentsFormatter.localizedString(from: $0, style: .default) }.flatMap { $0.isEmpty ? nil : $0 }
            let credential = AppleCredential(identityToken: token, authorizationCode: apple.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }, nonce: nonce, name: name)
            Task { await signIn(credential) }
        case .failure(let error):
            // 사용자가 창을 닫은 것은 실패가 아니다.
            if (error as? ASAuthorizationError)?.code != .canceled { onError("Apple 로그인을 마치지 못했어요. 잠시 후 다시 시도해 주세요.") }
        }
    }

    private func signIn(_ credential: AppleCredential) async {
        isWorking = true
        defer { isWorking = false }
        do {
            if case .needsProfile(let email) = try await session.signIn(with: credential) { onNewcomer(AppleNewcomer(email: email, credential: credential)) }
        } catch {
            onError(AppleSignInMessage.text(for: error))
        }
    }
}

enum AppleSignInMessage {
    static func text(for error: any Error) -> String? {
        guard let failure = APIError.from(error) else { return nil }
        return switch failure.code {
        case .notFound, .unknown: "아직 이 서버에서는 Apple 로그인을 쓸 수 없어요. 이메일로 로그인해 주세요."
        case .authOauthFailed: "Apple 확인 시간이 지났거나 연결하지 못했어요. 처음부터 다시 시도해 주세요."
        case .userEmailTaken: "이 이메일로 가입하고 인증을 마치지 않은 계정이 있어요. 메일 인증을 먼저 마쳐 주세요."
        default: failure.userMessage
        }
    }
}
