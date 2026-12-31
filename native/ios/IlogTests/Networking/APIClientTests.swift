import Foundation
import os
import Testing
@testable import Ilog

struct APIClientTests {
    @Test func readsAreRetriedOnTemporaryFailure() async throws {
        let calls = OSAllocatedUnfairLock(initialState: 0)
        let server = StubServer { _ in
            calls.withLock { $0 += 1; return $0 } < 3 ? .fault(503, "E_DB_UNAVAILABLE") : .json(#"{"items":[],"nextCursor":null}"#)
        }
        #expect(try await server.client().send(.trendingTags).items.isEmpty)
        #expect(server.requests.count == 3)
    }

    @Test func writesAreNeverRepeated() async {
        let server = StubServer { _ in .fault(503, "E_DB_UNAVAILABLE") }
        await #expect(throws: APIError.self) { try await server.client().send(.postComment("안녕", episode: "e", parent: nil)) }
        #expect(server.requests.count == 1)
    }

    @Test func faultKeepsServerMessageAndRequestID() async throws {
        let server = StubServer { _ in .fault(404, "E_EPISODE_NOT_FOUND") }
        let error = await #expect(throws: APIError.self) { try await server.client().send(.episode("x")) }
        guard case .server(let fault) = error else { Issue.record("서버 오류가 아님"); return }
        #expect(fault.code == .episodeNotFound)
        #expect((fault.requestID, fault.message) == ("req-1", "안내"))
    }

    @Test func proxyErrorPagesStillGiveReadableMessage() async {
        let server = StubServer { _ in StubServer.Reply(status: 502, body: Data("<html>".utf8)) }
        let error = await #expect(throws: APIError.self) { try await server.client().send(.episode("x")) }
        #expect(error?.userMessage.contains("<") == false)
        #expect(error?.code == .unknown)
    }

    @Test(arguments: [(URLError.Code.notConnectedToInternet, APIError.offline), (.timedOut, .timedOut)])
    func connectionProblemsAreNamed(code: URLError.Code, expected: APIError) async {
        let server = StubServer { _ in .fail(code) }
        #expect(await #expect(throws: APIError.self) { try await server.client().send(.me) } == expected)
    }

    @Test func expirationFiresOnlyWhenSignedIn() async throws {
        let server = StubServer { _ in .fault(401, "E_AUTH_REQUIRED") }
        let client = server.client()
        client.install(SessionToken(name: "__Secure-authjs.session-token", value: "abc"))
        _ = try? await client.send(.me)
        var events = client.sessionExpirations.makeAsyncIterator()
        #expect(await events.next() != nil)
        client.clearCookies()
        #expect(client.sessionToken == nil)
    }

    @Test func waitTimesFollowTheServer() {
        let policy = RetryPolicy()
        let limited = { (wait: TimeInterval?) in APIError.server(ServerFault(status: 429, rawCode: "E_RATE_LIMITED", message: "", retryAfter: wait)) }
        #expect(policy.delay(after: limited(2), attempt: 1, method: .get) == 2)
        #expect(policy.delay(after: limited(60), attempt: 1, method: .get) == nil)
        #expect(policy.delay(after: limited(nil), attempt: 1, method: .get) == nil)
        #expect(policy.delay(after: .timedOut, attempt: 2, method: .get, jitter: 1) == 0.8)
        #expect(policy.delay(after: .timedOut, attempt: 3, method: .get) == nil)
    }
}
