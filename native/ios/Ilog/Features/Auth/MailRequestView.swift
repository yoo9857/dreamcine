import SwiftUI

struct MailRequestView: View {
    enum Kind { case resetPassword, verification }
    let kind: Kind
    @Environment(\.api) private var api
    @Environment(\.dismiss) private var dismiss
    @State private var email = ""
    @State private var error: String?
    @State private var isSent = false

    var body: some View {
        ScrollView {
            if isSent {
                // 계정이 있는지는 알려주지 않는다. (07_AUTH_SECURITY §11)
                PromptView(symbol: "envelope.badge.fill", title: "메일을 확인해 주세요", message: "가입된 주소라면 곧 메일이 도착해요. 안 보이면 스팸함도 확인해 주세요.",
                           action: ("로그인으로 돌아가기", { dismiss() })).padding(.top, 60)
            } else {
                VStack(alignment: .leading, spacing: 22) {
                    Text(kind == .resetPassword ? "가입한 이메일로 비밀번호를 바꿀 수 있는 링크를 보내 드려요." : "가입한 이메일로 인증 링크를 다시 보내 드려요.").foregroundStyle(Theme.secondary)
                    InputField(title: "가입한 이메일") {
                        TextField("", text: $email).textContentType(.emailAddress).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
                    }
                    InlineError(message: error)
                    AsyncButton(action: submit) { Text("메일 받기").frame(maxWidth: .infinity) }.buttonStyle(.primary).disabled(!email.contains("@"))
                }
                .padding(24).frame(maxWidth: 480).frame(maxWidth: .infinity)
            }
        }
        .background(Theme.background)
        .navigationTitle(kind == .resetPassword ? "비밀번호 찾기" : "인증 메일 다시 받기").toolbarTitleDisplayMode(.inline)
    }

    private func submit() async {
        let address = email.trimmingCharacters(in: .whitespaces)
        do {
            _ = try await api.send(kind == .resetPassword ? .forgotPassword(email: address) : .resendVerification(email: address))
            isSent = true
        } catch {
            self.error = APIError.from(error)?.userMessage
        }
    }
}
