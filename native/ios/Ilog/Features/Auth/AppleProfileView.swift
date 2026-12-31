import SwiftUI

/// Apple 로 처음 온 사람이 한 화면에서 마치는 가입. 비밀번호와 메일 인증이 필요 없다.
struct AppleProfileView: View {
    let newcomer: AppleNewcomer
    @Environment(\.api) private var api
    @Environment(SessionStore.self) private var session
    @State private var draft: MemberDraft?
    @State private var failure: APIError?
    @State private var message: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                VStack(alignment: .leading, spacing: 6) {
                    Text("거의 다 됐어요").font(.title.bold()).foregroundStyle(Theme.text).accessibilityAddTraits(.isHeader)
                    Label(newcomer.email, systemImage: "applelogo").font(.subheadline).foregroundStyle(Theme.secondary)
                }
                if let draft { MemberFields(draft: draft, failure: failure) }
                InlineError(message: message)
            }
            .padding(24).frame(maxWidth: 480).frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Theme.background)
        .navigationTitle("Apple로 가입").toolbarTitleDisplayMode(.inline)
        .safeAreaInset(edge: .bottom) {
            AsyncButton(action: submit) { Text("가입하고 시작하기").frame(maxWidth: .infinity) }
                .buttonStyle(.primary).disabled(draft?.isReady != true).accessibilityIdentifier("apple-finish")
                .padding(.horizontal, 24).padding(.vertical, 12).frame(maxWidth: 480).frame(maxWidth: .infinity).bottomBar()
        }
        .onAppear {
            guard draft == nil else { return }
            let fresh = MemberDraft(api: api)
            fresh.displayName = newcomer.credential.name ?? ""
            draft = fresh
        }
    }

    private func submit() async {
        guard let draft else { return }
        (failure, message) = (nil, nil)
        do {
            _ = try await draft.register { [session, newcomer] in try await session.signIn(with: newcomer.credential, profile: $0) }
        } catch {
            failure = APIError.from(error)
            if failure?.code != .userHandleTaken { message = AppleSignInMessage.text(for: error) }
        }
    }
}
