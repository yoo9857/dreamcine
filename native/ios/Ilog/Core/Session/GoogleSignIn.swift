import CryptoKit
import Foundation

/// Google 로그인 한 번. 앱에 비밀 값을 두지 않는 설치형 앱의 방식(PKCE)이라 외부 라이브러리가 필요 없다.
/// https://developers.google.com/identity/protocols/oauth2/native-app
struct GoogleSignIn: Sendable {
    enum Failure: Error { case cancelled, badReply }

    let clientID: String
    private let configuration: URLSessionConfiguration
    private let nonce = AppleCredential.makeNonce()
    private let state = AppleCredential.makeNonce()
    /// 창을 연 것이 우리임을 코드를 바꿀 때 증명한다. 주소를 가로챈 다른 앱은 이 값을 모른다.
    private let verifier = AppleCredential.makeNonce()
    private static let tokenURL = URL(string: "https://oauth2.googleapis.com/token")!

    init(clientID: String, configuration: URLSessionConfiguration = .ephemeral) {
        self.clientID = clientID
        self.configuration = configuration
    }

    /// 클라이언트 ID 를 뒤집은 것. Google 은 이 주소로만 답을 돌려준다.
    var scheme: String { clientID.split(separator: ".").reversed().joined(separator: ".") }
    private var redirect: String { "\(scheme):/oauth2redirect" }

    /// 사람이 계정을 고르는 Google 의 화면.
    var page: URL {
        URL(string: "https://accounts.google.com/o/oauth2/v2/auth")!.appending(queryItems: [
            URLQueryItem(name: "client_id", value: clientID),
            URLQueryItem(name: "redirect_uri", value: redirect),
            URLQueryItem(name: "response_type", value: "code"),
            URLQueryItem(name: "scope", value: "openid email profile"),
            URLQueryItem(name: "state", value: state),
            URLQueryItem(name: "nonce", value: AppleCredential.hash(nonce)),
            URLQueryItem(name: "code_challenge", value: Self.base64URL(Data(SHA256.hash(data: Data(verifier.utf8))))),
            URLQueryItem(name: "code_challenge_method", value: "S256"),
        ])
    }

    /// 돌아온 주소에서 코드를 꺼내 신원 토큰으로 바꾼다. 토큰이 진짜인지는 우리 서버가 확인한다.
    func credential(from reply: URL) async throws -> GoogleCredential {
        let items = URLComponents(url: reply, resolvingAgainstBaseURL: false)?.queryItems ?? []
        func value(_ name: String) -> String? { items.first { $0.name == name }?.value }
        if value("error") == "access_denied" { throw Failure.cancelled }
        guard value("state") == state, let code = value("code") else { throw Failure.badReply }

        var request = URLRequest(url: Self.tokenURL)
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        request.httpBody = Data(Endpoint<NoContent>.formEncode([
            "client_id": clientID, "code": code, "code_verifier": verifier, "grant_type": "authorization_code", "redirect_uri": redirect,
        ]).utf8)
        let session = URLSession(configuration: configuration)
        defer { session.finishTasksAndInvalidate() }
        let (data, response) = try await session.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200, let tokens = try? JSONDecoder().decode(Tokens.self, from: data) else { throw Failure.badReply }
        return GoogleCredential(identityToken: tokens.id_token, nonce: nonce, name: Self.name(in: tokens.id_token))
    }

    private struct Tokens: Decodable { let id_token: String }
    private struct Claims: Decodable { let name: String? }

    /// 가입 화면에 미리 적어 둘 이름. 틀려도 사람이 고칠 수 있어 서명은 보지 않는다.
    private static func name(in token: String) -> String? {
        let parts = token.split(separator: ".")
        guard parts.count == 3 else { return nil }
        let plain = parts[1].replacing("-", with: "+").replacing("_", with: "/")
        let padded = plain + String(repeating: "=", count: (4 - plain.count % 4) % 4)
        return Data(base64Encoded: String(padded)).flatMap { try? JSONDecoder().decode(Claims.self, from: $0) }?.name
    }

    private static func base64URL(_ data: Data) -> String {
        data.base64EncodedString().replacing("+", with: "-").replacing("/", with: "_").replacing("=", with: "")
    }
}
