import Foundation

// MARK: 계정

private struct DeletionBody: Encodable { let confirmation: String; let password, reason: String? }
struct CSRFToken: Decodable, Sendable { let csrfToken: String }

struct AuthRedirect: Decodable, Sendable { let url: URL? }

private struct ProfileBody: Encodable {
    let displayName: String
    let bio: String?
    private enum CodingKeys: CodingKey { case displayName, bio }
    /// 빈 소개는 "지우기" 다. 필드를 빼면 서버는 그대로 두라는 뜻으로 읽는다.
    func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(displayName, forKey: .displayName)
        try container.encode(bio, forKey: .bio)
    }
}

extension Endpoint where Response == CSRFToken {
    static var csrf: Self { Endpoint(path: ["auth", "csrf"]) }
}

extension Endpoint where Response == AuthRedirect {
    /// Auth.js 는 이 헤더가 있어야 302 대신 JSON 으로 답한다.
    private static var asJSON: [String: String] { ["X-Auth-Return-Redirect": "1"] }

    static func signIn(identifier: String, password: String, csrf: String) -> Self {
        Endpoint(method: .post, path: ["auth", "callback", "credentials"],
                 body: .form(["email": identifier, "password": password, "csrfToken": csrf]), headers: asJSON)
    }

    static func signOut(csrf: String) -> Self {
        Endpoint(method: .post, path: ["auth", "signout"], body: .form(["csrfToken": csrf]), headers: asJSON)
    }
}

private struct AppleBody: Encodable { let identityToken, nonce: String; let authorizationCode: String?; let profile: MemberProfile? }
private struct GoogleBody: Encodable { let identityToken, nonce: String; let profile: MemberProfile? }

extension Endpoint where Response == SocialProviders {
    /// 서버가 켜 둔 소셜 로그인. 앱은 여기에 있는 버튼만 그린다.
    static var socialProviders: Self { Endpoint(path: ["auth", "social"]) }
}

extension Endpoint where Response == SocialReply {
    /// 처음 온 사람이면 `PROFILE_REQUIRED` 가 온다. 가입 정보를 담아 같은 신원으로 한 번 더 보낸다.
    static func socialSignIn(_ credential: SocialCredential, profile: MemberProfile?) -> Self {
        switch credential {
        case .apple(let apple):
            Endpoint(method: .post, path: ["auth", "apple"],
                     body: .json(AppleBody(identityToken: apple.identityToken, nonce: apple.nonce, authorizationCode: apple.authorizationCode, profile: profile)))
        case .google(let google):
            Endpoint(method: .post, path: ["auth", "google"], body: .json(GoogleBody(identityToken: google.identityToken, nonce: google.nonce, profile: profile)))
        }
    }
}

extension Endpoint where Response == Me {
    static var me: Self { Endpoint(path: ["me"]) }

    static func updateProfile(displayName: String, bio: String?) -> Self {
        Endpoint(method: .patch, path: ["me"], body: .json(ProfileBody(displayName: displayName, bio: bio)))
    }
}

extension Endpoint where Response == SignupReply {
    static func signUp(_ form: SignupForm) -> Self { Endpoint(method: .post, path: ["auth", "signup"], body: .json(form)) }
}

extension Endpoint where Response == FreeHandle {
    static func freeHandle(wanted: String) -> Self { Endpoint(path: ["auth", "handle"], query: [URLQueryItem(name: "wanted", value: wanted)]) }
}

extension Endpoint where Response == NoContent {
    static func forgotPassword(email: String) -> Self {
        Endpoint(method: .post, path: ["auth", "password", "forgot"], body: .json(["email": email]))
    }

    static func resendVerification(email: String) -> Self {
        Endpoint(method: .post, path: ["auth", "verification", "resend"], body: .json(["email": email]))
    }

    static func deleteAccount(handle: String, password: String?, reason: String?) -> Self {
        Endpoint(method: .delete, path: ["account"], body: .json(DeletionBody(confirmation: handle, password: password, reason: reason)))
    }
}
