import Foundation

/// 로그인이 필요한 행동의 공통 문. 로그인하지 않았으면 행동 대신 로그인 화면을 연다.
@MainActor
struct MemberGate {
    let session: SessionStore
    let router: Router

    @discardableResult
    func callAsFunction(_ action: () async throws -> Void) async -> Bool {
        guard session.me != nil else { router.sheet = .signIn; return false }
        do {
            try await action()
            return true
        } catch {
            router.say(error)
            return false
        }
    }
}
