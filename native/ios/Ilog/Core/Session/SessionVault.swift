import Foundation

struct StoredSession: Codable, Equatable, Sendable {
    let token: SessionToken
    /// 오프라인으로 앱을 켜도 로그인 상태로 보이게 하려고 함께 둔다.
    var me: Me
}

protocol SessionVault: Sendable {
    func load() -> StoredSession?
    func save(_ session: StoredSession)
    func clear()
}
