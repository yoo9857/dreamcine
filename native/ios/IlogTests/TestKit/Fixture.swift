import Foundation
@testable import Ilog

/// 운영 서버가 실제로 돌려준 응답. 계약이 바뀌면 새로 받아 갈아 끼운다.
enum Fixture {
    private final class Anchor {}
    static func data(_ name: String) throws -> Data {
        guard let url = Bundle(for: Anchor.self).url(forResource: name, withExtension: "json") else { throw CocoaError(.fileNoSuchFile) }
        return try Data(contentsOf: url)
    }
    static func decode<T: Decodable>(_ type: T.Type, _ name: String) throws -> T { try JSONDecoder.ilog.decode(type, from: data(name)) }
    static let me = #"{"id":"u1","handle":"tester","email":"t@ilog.test","displayName":"테스터","bio":null,"avatarUrl":null,"hasPassword":true,"role":"VIEWER","status":"ACTIVE","emailVerified":null,"createdAt":"2026-01-01T00:00:00.000Z"}"#
}

final class MemoryVault: SessionVault, @unchecked Sendable {
    private let lock = NSLock()
    private var stored: StoredSession?
    init(_ stored: StoredSession? = nil) { self.stored = stored }
    func load() -> StoredSession? { lock.withLock { stored } }
    func save(_ session: StoredSession) { lock.withLock { stored = session } }
    func clear() { lock.withLock { stored = nil } }
}
