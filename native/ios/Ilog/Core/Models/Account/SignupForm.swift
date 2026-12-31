import Foundation

/// 가입 방법과 관계없이 묻는 것. 성별, 가입 목적, 국가는 서버가 선택으로 받으며 웹도 묻지 않는다.
struct MemberProfile: Encodable, Sendable, Equatable {
    var handle: String
    var displayName: String
    /// yyyy-MM-dd
    var birthDate: String
    var acceptTerms: Bool
    var marketingConsent: Bool
}

struct SignupForm: Encodable, Sendable {
    var email: String
    var password: String
    var handle: String
    var displayName: String
    /// yyyy-MM-dd
    var birthDate: String
    var acceptTerms: Bool
    var marketingConsent: Bool
}

extension SignupForm {
    init(email: String, password: String, profile: MemberProfile) {
        self.init(email: email, password: password, handle: profile.handle, displayName: profile.displayName, birthDate: profile.birthDate,
                  acceptTerms: profile.acceptTerms, marketingConsent: profile.marketingConsent)
    }
}

/// 계정은 만들어졌지만 메일은 못 보냈을 수 있다.
struct SignupReply: Decodable, Sendable { let handle: String; let verificationEmailSent: Bool }

/// 지금 가입에 쓸 수 있는 아이디. 원한 것이 이미 있으면 서버가 숫자를 붙여 준다.
struct FreeHandle: Decodable, Sendable, Equatable { let handle: String; let available: Bool }
