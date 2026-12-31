import Foundation
import Testing
@testable import Ilog

/// 한 사람의 시청 기록이 다른 사람에게 보이면 안 된다.
@MainActor
struct PlayerOwnershipTests {
    private let watched = WatchReporter.Watched(position: 12, duration: 30, isCompleted: false)

    private func setUp(signedIn: Bool) throws -> (PlayerFactory, SessionStore, WatchHistory) {
        let server = StubServer { $0.path == "/api/me" ? .json(Fixture.me) : .json(#"{"csrfToken":"c","url":"https://ilog.test/"}"#, headers: ["Set-Cookie": "__Secure-authjs.session-token=t; Path=/; Secure"]) }
        let api = server.client()
        let me = try JSONDecoder.ilog.decode(Me.self, from: Data(Fixture.me.utf8))
        let vault = MemoryVault(signedIn ? StoredSession(token: SessionToken(name: "__Secure-authjs.session-token", value: "t"), me: me) : nil)
        let session = SessionStore(api: api, vault: vault)
        let history = WatchHistory(owner: session.me?.handle, directory: .temporaryDirectory.appending(path: UUID().uuidString))
        return (PlayerFactory(api: api, session: session, history: history, activity: ActivityLog(directory: .temporaryDirectory, isEnabled: { false }), rewards: RewardsStore(api: api), downloads: DownloadStore(directory: .temporaryDirectory.appending(path: UUID().uuidString))), session, history)
    }

    @Test func memberWatchingIsNotLeftForTheNextPerson() async throws {
        let (factory, session, history) = try setUp(signedIn: true)
        let ref = EpisodeRef(id: "e", title: "회원이 보던 작품")
        let record = factory.recorder(for: "e") { ref }
        record(watched)
        #expect(history.entries.count == 1)
        await session.signOut()
        await history.switchUser(to: nil)
        record(watched)
        #expect(history.entries.isEmpty)
    }

    @Test func guestKeepsTheirPlaceWhenSigningIn() async throws {
        let (factory, session, history) = try setUp(signedIn: false)
        let ref = EpisodeRef(id: "e", title: "로그인 전에 보던 작품")
        let record = factory.recorder(for: "e") { ref }
        try await session.signIn(identifier: "tester", password: "p")
        await history.switchUser(to: "tester")
        record(watched)
        #expect(history.entries.map(\.id) == ["e"])
    }
}
