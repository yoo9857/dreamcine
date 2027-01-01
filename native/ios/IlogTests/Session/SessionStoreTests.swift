import Foundation
import Testing
@testable import Ilog

@MainActor
struct SessionStoreTests {
    private static let token = SessionToken(name: "__Secure-authjs.session-token", value: "tok")
    private static func stored() throws -> StoredSession {
        StoredSession(token: token, me: try JSONDecoder.ilog.decode(Me.self, from: Data(Fixture.me.utf8)))
    }

    private static func authServer(redirect: String, setsCookie: Bool) -> StubServer {
        StubServer { request in
            switch request.path {
            case "/api/auth/csrf": .json(#"{"csrfToken":"c1"}"#)
            case "/api/auth/callback/credentials":
                .json(#"{"url":"\#(redirect)"}"#, headers: setsCookie ? ["Set-Cookie": "__Secure-authjs.session-token=tok; Path=/; Secure; HttpOnly"] : [:])
            case "/api/me": .json(Fixture.me)
            default: .json("{}")
            }
        }
    }

    @Test func signInStoresTheSession() async throws {
        let server = Self.authServer(redirect: "https://dreamfixo.com/", setsCookie: true)
        let vault = MemoryVault()
        let store = SessionStore(api: server.client(), vault: vault)
        try await store.signIn(identifier: "tester", password: "p+w")
        #expect(store.me?.handle == "tester")
        #expect(vault.load()?.token.value == "tok")
        let login = try #require(server.requests.first { $0.path.hasSuffix("credentials") })
        #expect(login.body == "csrfToken=c1&email=tester&password=p%2Bw")
        #expect(login.headers["Origin"] == server.origin.absoluteString)
    }

    // MARK: Apple

    private static let credential = SocialCredential.apple(AppleCredential(identityToken: "token", authorizationCode: "code", nonce: "raw-nonce", name: "김관객"))

    @Test func appleMemberSignsInWithTheSameSession() async throws {
        let server = StubServer { request in
            request.path == "/api/auth/apple" ? .json(#"{"status":"SIGNED_IN"}"#, headers: ["Set-Cookie": "__Secure-authjs.session-token=apple; Path=/; Secure; HttpOnly"]) : .json(Fixture.me)
        }
        let vault = MemoryVault()
        let store = SessionStore(api: server.client(), vault: vault)
        #expect(try await store.signIn(with: Self.credential) == .signedIn)
        #expect(vault.load()?.token.value == "apple")
        let body = try #require(server.requests.first?.body)
        #expect(body.contains(#""nonce":"raw-nonce""#))
        #expect(!body.contains("profile"))
    }

    @Test func appleNewcomerIsAskedForConsentFirst() async throws {
        let server = StubServer { _ in .json(#"{"status":"PROFILE_REQUIRED","email":"new@ilog.test"}"#) }
        let store = SessionStore(api: server.client(), vault: MemoryVault())
        #expect(try await store.signIn(with: Self.credential) == .needsProfile(email: "new@ilog.test"))
        #expect(store.me == nil)
    }

    @Test func googleMemberSignsInWithTheSameSession() async throws {
        let server = StubServer { request in
            request.path == "/api/auth/google" ? .json(#"{"status":"SIGNED_IN"}"#, headers: ["Set-Cookie": "__Secure-authjs.session-token=google; Path=/; Secure; HttpOnly"]) : .json(Fixture.me)
        }
        let vault = MemoryVault()
        let store = SessionStore(api: server.client(), vault: vault)
        #expect(try await store.signIn(with: .google(GoogleCredential(identityToken: "id", nonce: "raw", name: nil))) == .signedIn)
        #expect(vault.load()?.token.value == "google")
        #expect(server.requests.first?.body.contains(#""nonce":"raw""#) == true)
    }

    @Test func aWrongPasswordWhileDeletingDoesNotSignOut() async throws {
        let server = StubServer { _ in .fault(401, "E_AUTH_INVALID_CREDENTIALS") }
        let store = SessionStore(api: server.client(), vault: MemoryVault(try Self.stored()))
        let watcher = Task { await store.observeExpirations() }
        await #expect(throws: APIError.self) { try await store.deleteAccount(password: "wrong", reason: nil) }
        try await Task.sleep(for: .milliseconds(50))
        watcher.cancel()
        #expect(store.me?.handle == "tester")
    }

    @Test func noncesAreFreshAndOnlyTheHashLeavesTheApp() {
        #expect(AppleCredential.makeNonce() != AppleCredential.makeNonce())
        #expect(AppleCredential.makeNonce().count == 64)
        #expect(AppleCredential.hash("abc") == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
    }

    @Test func wrongPasswordIsRejected() async {
        let server = Self.authServer(redirect: "https://dreamfixo.com/login?error=CredentialsSignin&code=credentials", setsCookie: false)
        let store = SessionStore(api: server.client(), vault: MemoryVault())
        await #expect(throws: SignInFailure.rejected) { try await store.signIn(identifier: "tester", password: "x") }
        #expect(store.me == nil)
    }

    @Test func offlineLaunchKeepsTheUserSignedIn() async throws {
        let server = StubServer { _ in .fail(.notConnectedToInternet) }
        let store = SessionStore(api: server.client(), vault: MemoryVault(try Self.stored()))
        await store.refresh()
        #expect(store.me?.handle == "tester")
    }

    @Test func revokedSessionSignsOutAndClearsTheVault() async throws {
        let server = StubServer { _ in .fault(401, "E_AUTH_REQUIRED") }
        let vault = MemoryVault(try Self.stored())
        let store = SessionStore(api: server.client(), vault: vault)
        let watcher = Task { await store.observeExpirations() }
        await store.refresh()
        for _ in 0..<100 where store.me != nil { try await Task.sleep(for: .milliseconds(10)) }
        watcher.cancel()
        #expect(store.state == .guest)
        #expect(store.didExpire)
        #expect(vault.load() == nil)
    }

    @Test func signOutWorksWithoutTheServer() async throws {
        let server = StubServer { _ in .fail(.notConnectedToInternet) }
        let (client, vault) = (server.client(), MemoryVault(try Self.stored()))
        let store = SessionStore(api: client, vault: vault)
        await store.signOut()
        #expect(store.state == .guest)
        #expect(client.sessionToken == nil)
        #expect(vault.load() == nil)
    }
}
