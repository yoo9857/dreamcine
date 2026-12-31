import Foundation
import Observation

/// 메일 확인을 기다리는 새 계정. 비밀번호는 확인 직후 바로 들어가려고 이 화면이 떠 있는 동안만 들고 있는다.
struct PendingAccount: Equatable {
    let email, password: String
    let isMailSent: Bool
}

@MainActor @Observable
final class SignUpModel {
    var email = ""
    var password = ""
    let draft: MemberDraft
    private(set) var failure: APIError?
    private(set) var pending: PendingAccount?

    private let api: APIClient
    init(api: APIClient) {
        self.api = api
        draft = MemberDraft(api: api)
    }

    private var address: String { email.trimmingCharacters(in: .whitespaces) }
    var isPasswordValid: Bool { password.count >= 10 }
    var isReady: Bool { address.wholeMatch(of: /[^@\s]+@[^@\s]+\.[^@\s]+/) != nil && isPasswordValid && draft.isReady }

    /// 서버의 문장은 영어일 수 있어 우리 말로 바꿔 그 칸 아래에 둔다.
    var emailError: String? { failure?.code == .userEmailTaken ? "이미 가입한 이메일이에요. 로그인해 주세요." : failure?.fields["email"] == nil ? nil : "이메일 주소를 확인해 주세요." }
    var passwordError: String? { failure?.fields["password"] == nil ? nil : "비밀번호를 확인해 주세요." }
    /// 어느 칸의 문제인지 알 수 없는 실패.
    var generalError: String? {
        guard let failure, failure.fields.isEmpty, failure.code != .userEmailTaken, failure.code != .userHandleTaken else { return nil }
        return failure.userMessage
    }

    func submit() async {
        failure = nil
        do {
            let reply = try await draft.register { [api, address, password] in try await api.send(.signUp(SignupForm(email: address, password: password, profile: $0))) }
            pending = PendingAccount(email: address, password: password, isMailSent: reply.verificationEmailSent)
        } catch {
            failure = APIError.from(error)
        }
    }
}
