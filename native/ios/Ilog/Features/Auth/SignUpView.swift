import SwiftUI

/// 한 화면에서 끝나는 가입. 웹과 같은 것만 묻는다.
struct SignUpView: View {
    @Environment(\.api) private var api
    @State private var model: SignUpModel?

    var body: some View {
        ZStack {
            if let model { if let pending = model.pending { VerifyMailView(account: pending) } else { form(model) } }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Theme.background)
        .navigationTitle("새 계정 만들기").toolbarTitleDisplayMode(.inline)
        .onAppear { if model == nil { model = SignUpModel(api: api) } }
    }

    private func form(@Bindable _ model: SignUpModel) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                Text("이메일을 확인하면 바로 시작할 수 있어요.").font(.subheadline).foregroundStyle(Theme.secondary)
                InputField(title: "이메일", error: model.emailError) {
                    TextField("", text: $model.email).textContentType(.emailAddress).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
                        .accessibilityIdentifier("email")
                }
                PasswordField(hint: model.isPasswordValid ? "좋아요" : "10자 이상 (지금 \(model.password.count)자)", error: model.passwordError, text: $model.password, contentType: .newPassword)
                MemberFields(draft: model.draft, failure: model.failure)
                InlineError(message: model.generalError)
            }
            .padding(24).frame(maxWidth: 480).frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom) {
            AsyncButton { await model.submit() } label: { Text("가입하기").frame(maxWidth: .infinity) }
                .buttonStyle(.primary).disabled(!model.isReady).accessibilityIdentifier("finish-signup")
                .padding(.horizontal, 24).padding(.vertical, 12).frame(maxWidth: 480).frame(maxWidth: .infinity).bottomBar()
        }
    }
}
