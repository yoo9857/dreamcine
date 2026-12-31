import CryptoKit
import Foundation

/// Apple 이 이 기기의 사용자에 대해 써 준 신원.
struct AppleCredential: Sendable {
    let identityToken: String
    let authorizationCode: String?
    /// 원문. Apple 에는 해시만 보내므로, 토큰을 가로챈 쪽은 이 값을 모른다.
    let nonce: String
    /// Apple 은 이름을 처음 한 번만 준다.
    let name: String?

    static func makeNonce() -> String {
        var bytes = [UInt8](repeating: 0, count: 32)
        let status = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        // 난수를 못 얻으면 안전한 로그인을 할 수 없다. 약한 값으로 계속하지 않는다.
        precondition(status == errSecSuccess, "난수를 만들 수 없음")
        return Data(bytes).map { String(format: "%02x", $0) }.joined()
    }

    static func hash(_ nonce: String) -> String { SHA256.hash(data: Data(nonce.utf8)).map { String(format: "%02x", $0) }.joined() }
}

struct AppleSignInReply: Decodable, Sendable {
    enum Status: String, OpenEnum {
        case signedIn = "SIGNED_IN", profileRequired = "PROFILE_REQUIRED", unknown
        static let fallback = Status.unknown
    }
    let status: Status
    let email: String?
}

struct SocialProviders: Decodable, Sendable { let providers: [String] }
