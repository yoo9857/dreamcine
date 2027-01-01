import Foundation
import Testing
@testable import Ilog

struct GoogleSignInTests {
    private func query(_ url: URL) -> [String: String] {
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        return Dictionary(items.map { ($0.name, $0.value ?? "") }) { first, _ in first }
    }

    @Test func thePageCarriesOnlyHashesOfItsSecrets() {
        let google = GoogleSignIn(clientID: "123-abc.apps.googleusercontent.com")
        let sent = query(google.page)
        #expect(google.scheme == "com.googleusercontent.apps.123-abc")
        #expect(sent["redirect_uri"] == "com.googleusercontent.apps.123-abc:/oauth2redirect")
        #expect(sent["scope"] == "openid email profile")
        #expect(sent["code_challenge_method"] == "S256")
        // 32바이트 해시를 주소에 쓸 수 있는 글자로 적으면 43자다.
        #expect(sent["code_challenge"]?.wholeMatch(of: /[A-Za-z0-9_-]{43}/) != nil)
        #expect(sent["nonce"]?.count == 64)
        #expect(query(GoogleSignIn(clientID: "123-abc.apps.googleusercontent.com").page)["state"] != sent["state"])
    }

    @Test func aReplyWeDidNotAskForIsRefused() async {
        let google = GoogleSignIn(clientID: "a.b")
        await #expect(throws: GoogleSignIn.Failure.badReply) { try await google.credential(from: URL(string: "b.a:/oauth2redirect?state=other&code=x")!) }
        await #expect(throws: GoogleSignIn.Failure.cancelled) { try await google.credential(from: URL(string: "b.a:/oauth2redirect?error=access_denied")!) }
    }
}
