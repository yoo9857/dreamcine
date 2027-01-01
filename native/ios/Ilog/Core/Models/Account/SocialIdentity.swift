import Foundation

/// 비밀번호 없이 들어온 사람을 확인해 준 곳.
enum SocialCredential: Sendable {
    case apple(AppleCredential), google(GoogleCredential)

    /// 화면에 적는 이름.
    var provider: String { switch self { case .apple: "Apple"; case .google: "Google" } }
    var name: String? { switch self { case .apple(let apple): apple.name; case .google(let google): google.name } }
}

/// Google 이 이 사람에 대해 써 준 신원.
struct GoogleCredential: Sendable {
    let identityToken: String
    /// 원문. Google 에는 해시만 보낸다.
    let nonce: String
    let name: String?
}

struct SocialReply: Decodable, Sendable {
    enum Status: String, OpenEnum {
        case signedIn = "SIGNED_IN", profileRequired = "PROFILE_REQUIRED", unknown
        static let fallback = Status.unknown
    }
    let status: Status
    let email: String?
}

struct SocialProviders: Decodable, Sendable {
    struct Google: Decodable, Sendable { let iosClientId: String? }
    let providers: [String]
    let google: Google?

    /// 이 앱의 Google 클라이언트 ID. 비밀이 아니고, 서버가 켜 두었을 때만 있다.
    var googleClientID: String? { providers.contains("google") ? google?.iosClientId : nil }
}
