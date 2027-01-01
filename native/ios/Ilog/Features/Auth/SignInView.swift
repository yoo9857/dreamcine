import SwiftUI

struct SignInView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(SessionStore.self) private var session
    @State private var identifier = ""
    @State private var password = ""
    @State private var error: String?
    @State private var failures = 0
    @State private var newcomer: SocialNewcomer?
    @FocusState private var isIdentifierFocused: Bool

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 22) {
                    VStack(spacing: 8) {
                        Image("Logo").resizable().scaledToFit().frame(height: 92).accessibilityLabel("ilog")
                        Text("창작은 자유롭게, 감상은 즐겁게").font(.title3.weight(.semibold)).foregroundStyle(Theme.text)
                    }
                    .padding(.top, 150).padding(.bottom, 8)
                    SocialSignIn(onNewcomer: { newcomer = $0 }, onError: { error = $0 })
                    fields
                    AsyncButton(action: submit) { Text("로그인").frame(maxWidth: .infinity) }
                        .buttonStyle(.primary).disabled(identifier.isEmpty || password.isEmpty).accessibilityIdentifier("submit")
                    HStack(spacing: 28) {
                        NavigationLink("비밀번호 찾기") { MailRequestView(kind: .resetPassword) }
                        NavigationLink("인증 메일 다시 받기") { MailRequestView(kind: .verification) }
                    }
                    .font(.footnote.weight(.medium)).foregroundStyle(Theme.secondary).frame(minHeight: 44)
                    HStack(spacing: 6) {
                        Text("처음이신가요?").foregroundStyle(Theme.secondary)
                        NavigationLink("새 계정 만들기") { SignUpView() }.fontWeight(.bold).foregroundStyle(Theme.brandBright).accessibilityIdentifier("signup")
                    }
                    .font(.subheadline).frame(minHeight: 44)
                }
                .padding(.horizontal, 24).frame(maxWidth: 460).frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
            .navigationDestination(item: $newcomer) { SocialProfileView(newcomer: $0) }
            .background { CinemaBackdrop() }
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("닫기", systemImage: "xmark") { dismiss() } } }
            .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
        }
        .sensoryFeedback(.error, trigger: failures)
        .onChange(of: session.me?.id) { if session.me != nil { dismiss() } }
    }

    private var fields: some View {
        VStack(spacing: 16) {
            InputField(title: "이메일 또는 아이디") {
                TextField("", text: $identifier)
                    .textContentType(.username).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
                    .submitLabel(.next).accessibilityIdentifier("identifier")
            }
            PasswordField(text: $password).submitLabel(.go).onSubmit { Task { await submit() } }.accessibilityIdentifier("password")
            InlineError(message: error)
        }
    }

    private func submit() async {
        guard !identifier.isEmpty, !password.isEmpty else { return }
        error = nil
        do {
            try await session.signIn(identifier: identifier.trimmingCharacters(in: .whitespaces), password: password)
        } catch SignInFailure.rejected {
            failures += 1
            error = "아이디와 비밀번호를 확인해 주세요. 가입한 뒤라면 메일 인증을 먼저 마쳐야 해요."
        } catch {
            failures += 1
            self.error = APIError.from(error)?.userMessage
        }
    }
}

/// 로그인 화면 위쪽에 깔리는 브랜드 장면. 아주 느리게 다가온다.
struct CinemaBackdrop: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isNear = false

    var body: some View {
        Theme.background
            .overlay(alignment: .top) {
                Image("Cinema").resizable().scaledToFill().scaleEffect(isNear ? 1.12 : 1)
                    .frame(maxWidth: .infinity).frame(height: 420).clipped()
                    .overlay { LinearGradient(colors: [.black.opacity(0.25), Theme.background.opacity(0.5), Theme.background], startPoint: .top, endPoint: .bottom) }
            }
            .ignoresSafeArea()
            .accessibilityHidden(true)
            .onAppear { if !reduceMotion { withAnimation(.easeInOut(duration: 16).repeatForever()) { isNear = true } } }
    }
}
