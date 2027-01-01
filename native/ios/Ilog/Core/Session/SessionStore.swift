import Foundation
import Observation

enum SignInFailure: Error, Equatable {
    /// 서버는 계정 존재 여부가 새지 않도록 비밀번호 오류, 미인증, 정지를 구분하지 않는다.
    case rejected
}

/// 누가 로그인해 있는지에 대한 유일한 답.
@MainActor @Observable
final class SessionStore {
    enum State: Equatable { case guest, member(Me) }

    private(set) var state: State = .guest
    /// 사용자가 직접 로그아웃한 것이 아니라 서버가 끊었을 때만 켜진다.
    var didExpire = false

    private let api: APIClient
    private let vault: any SessionVault

    init(api: APIClient, vault: any SessionVault) {
        self.api = api
        self.vault = vault
        // 저장된 세션을 바로 믿는다. 첫 화면이 비로그인으로 그려졌다가 바뀌며 두 번 받는 일이 없다.
        if let stored = vault.load() {
            api.install(stored.token)
            state = .member(stored.me)
        }
    }

    var me: Me? { if case .member(let me) = state { me } else { nil } }

    /// 서버 확인은 화면을 띄운 뒤에 한다.
    func refresh() async {
        guard me != nil else { return }
        do {
            adopt(try await api.send(.me))
        } catch {
            // 401 은 `observeExpirations` 가 처리한다. 그 외(오프라인 등)에는 로그인을 유지한다.
            Log.session.notice("프로필 갱신 보류")
        }
    }

    func observeExpirations() async {
        for await _ in api.sessionExpirations where me != nil {
            end()
            didExpire = true
        }
    }

    func signIn(identifier: String, password: String) async throws {
        let csrf = try await api.send(.csrf).csrfToken
        let reply: AuthRedirect
        do {
            reply = try await api.send(.signIn(identifier: identifier, password: password, csrf: csrf))
        } catch let error as APIError where error.isSessionInvalid {
            throw SignInFailure.rejected
        }
        let failed = reply.url.flatMap { URLComponents(url: $0, resolvingAgainstBaseURL: false) }?
            .queryItems?.contains { $0.name == "error" } ?? false
        guard !failed, api.sessionToken != nil else { throw SignInFailure.rejected }
        adopt(try await api.send(.me))
    }

    enum SocialResult: Equatable { case signedIn, needsProfile(email: String) }

    /// 처음 온 사람이면 가입 정보를 받아 같은 신원으로 한 번 더 부른다.
    func signIn(with credential: SocialCredential, profile: MemberProfile? = nil) async throws -> SocialResult {
        let reply = try await api.send(.socialSignIn(credential, profile: profile))
        switch reply.status {
        case .profileRequired: return .needsProfile(email: reply.email ?? "")
        case .signedIn:
            guard api.sessionToken != nil else { throw APIError.contract("세션 쿠키가 없음") }
            adopt(try await api.send(.me))
            return .signedIn
        case .unknown: throw APIError.contract("모르는 로그인 결과")
        }
    }

    /// 서버에 닿지 못해도 이 기기에서는 반드시 로그아웃된다.
    func signOut() async {
        do {
            let csrf = try await api.send(.csrf).csrfToken
            _ = try await api.send(.signOut(csrf: csrf))
        } catch {
            Log.session.notice("서버 로그아웃 실패, 기기에서만 지움")
        }
        end()
    }

    func updateProfile(displayName: String, bio: String) async throws {
        let bio = bio.trimmingCharacters(in: .whitespacesAndNewlines)
        adopt(try await api.send(.updateProfile(displayName: displayName, bio: bio.isEmpty ? nil : bio)))
    }

    func deleteAccount(password: String?, reason: String?) async throws {
        guard let me else { return }
        _ = try await api.send(.deleteAccount(handle: me.handle, password: password, reason: reason))
        end()
    }

    private func adopt(_ me: Me) {
        state = .member(me)
        if let token = api.sessionToken { vault.save(StoredSession(token: token, me: me)) }
    }

    private func end() {
        api.clearCookies()
        vault.clear()
        state = .guest
    }
}
