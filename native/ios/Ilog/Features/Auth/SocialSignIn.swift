import AuthenticationServices
import SwiftUI

/// Apple 이나 Google 이 확인했지만 아직 ilog 회원이 아닌 사람.
struct SocialNewcomer: Identifiable, Hashable {
    let id = UUID()
    let email: String
    let credential: SocialCredential

    static func == (left: Self, right: Self) -> Bool { left.id == right.id }
    func hash(into hasher: inout Hasher) { hasher.combine(id) }
}

/// 비밀번호 없이 들어오는 길. 서버가 켜 둔 공급자만 보인다.
struct SocialSignIn: View {
    let onNewcomer: (SocialNewcomer) -> Void
    let onError: (String?) -> Void

    @Environment(\.api) private var api
    @Environment(SessionStore.self) private var session
    @Environment(\.webAuthenticationSession) private var webAuthentication
    @State private var hasApple = false
    @State private var googleClientID: String?
    @State private var nonce = ""
    /// 답을 기다리는 단추. 그동안 다른 길도 눌리지 않는다.
    @State private var working: String?

    var body: some View {
        VStack(spacing: 18) {
            if hasApple || googleClientID != nil {
                VStack(spacing: 12) {
                    if hasApple { capsule("Apple", tint: .black) { appleButton }.accessibilityIdentifier("apple-signin") }
                    if let googleClientID { capsule("Google", tint: .black) { googleButton(googleClientID) }.accessibilityIdentifier("google-signin") }
                }
                .disabled(working != nil)
                HStack(spacing: 14) {
                    line
                    Text("또는 이메일로").font(.footnote).foregroundStyle(Theme.muted).fixedSize()
                    line
                }
            }
        }
        .animation(.easeOut(duration: 0.2), value: hasApple).animation(.easeOut(duration: 0.2), value: googleClientID)
        .task {
            let answer = try? await api.send(.socialProviders)
            hasApple = answer?.providers.contains("apple") ?? Self.showsAppleOffline
            googleClientID = answer?.googleClientID
        }
    }

    private func capsule(_ provider: String, tint: Color, @ViewBuilder _ button: () -> some View) -> some View {
        button().frame(height: 54).clipShape(.capsule)
            .overlay { if working == provider { ProgressView().tint(tint).frame(maxWidth: .infinity, maxHeight: .infinity).background(.white, in: .capsule) } }
    }

    /// Google 이 정한 단추의 모양. 표시의 색과 바탕을 바꾸지 않는다.
    private func googleButton(_ clientID: String) -> some View {
        Button { Task { await signInWithGoogle(clientID) } } label: {
            HStack(spacing: 10) {
                Image("GoogleG").resizable().frame(width: 19, height: 19).accessibilityHidden(true)
                Text("Google로 계속하기").font(.system(size: 20, weight: .medium))
            }
            .foregroundStyle(.black).frame(maxWidth: .infinity, maxHeight: .infinity).background(.white)
        }
    }

    /// 서버에 아직 없는 동안에도 개발 중에는 버튼을 보며 다듬을 수 있게 한다. 출시 빌드에서는 숨긴다.
    private static let showsAppleOffline: Bool = {
        #if DEBUG
        true
        #else
        false
        #endif
    }()

    @ViewBuilder private var appleButton: some View {
        #if DEBUG
        // Apple 의 창은 자동 테스트로 누를 수 없다. 화면 테스트에서만 그 결과를 받은 것으로 친다.
        if ProcessInfo.processInfo.environment["ILOG_FAKE_APPLE"] != nil {
            Button("Apple로 계속하기") { Task { await signIn(.apple(AppleCredential(identityToken: "fake", authorizationCode: nil, nonce: AppleCredential.makeNonce(), name: "김관객"))) } }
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
            Task { await signIn(.apple(credential)) }
        case .failure(let error):
            // 사용자가 창을 닫은 것은 실패가 아니다.
            if (error as? ASAuthorizationError)?.code != .canceled { onError("Apple 로그인을 마치지 못했어요. 잠시 후 다시 시도해 주세요.") }
        }
    }

    private func signInWithGoogle(_ clientID: String) async {
        onError(nil)
        let google = GoogleSignIn(clientID: clientID)
        do {
            let reply = try await webAuthentication.authenticate(using: google.page, callback: .customScheme(google.scheme), additionalHeaderFields: [:])
            working = "Google"
            defer { working = nil }
            await signIn(.google(try await google.credential(from: reply)))
        } catch ASWebAuthenticationSessionError.canceledLogin {
            // 창을 닫은 것은 실패가 아니다.
        } catch GoogleSignIn.Failure.cancelled {
            // 허락하지 않은 것도 마찬가지다.
        } catch {
            if !(error is CancellationError) { onError("Google 로그인을 마치지 못했어요. 인터넷을 확인하고 다시 시도해 주세요.") }
        }
    }

    private func signIn(_ credential: SocialCredential) async {
        working = credential.provider
        defer { working = nil }
        do {
            if case .needsProfile(let email) = try await session.signIn(with: credential) { onNewcomer(SocialNewcomer(email: email, credential: credential)) }
        } catch {
            onError(SocialSignInMessage.text(for: error, from: credential.provider))
        }
    }
}

enum SocialSignInMessage {
    static func text(for error: any Error, from provider: String) -> String? {
        guard let failure = APIError.from(error) else { return nil }
        return switch failure.code {
        case .notFound, .unknown: "아직 이 서버에서는 \(provider) 로그인을 쓸 수 없어요. 이메일로 로그인해 주세요."
        case .authOauthFailed: "\(provider) 확인 시간이 지났거나 연결하지 못했어요. 처음부터 다시 시도해 주세요."
        case .userEmailTaken: "이미 쓰고 있는 이메일이에요. 이메일로 가입했다면 비밀번호로 로그인하고, 탈퇴했다면 그때 받은 메일로 30일 안에 되돌려 주세요."
        default: failure.userMessage
        }
    }
}
