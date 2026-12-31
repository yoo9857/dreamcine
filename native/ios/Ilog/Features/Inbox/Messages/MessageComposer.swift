import SwiftUI

struct MessageComposer: View {
    let send: (String) async throws -> Void
    @Environment(Router.self) private var router
    @State private var draft = ""

    private var text: String { draft.trimmingCharacters(in: .whitespacesAndNewlines) }

    var body: some View {
        VStack(spacing: 6) {
            HStack(alignment: .bottom, spacing: 10) {
                TextField("메시지를 입력하세요", text: $draft, axis: .vertical).lineLimit(1...6)
                    .padding(.horizontal, 16).padding(.vertical, 11)
                    .background(Color.white.opacity(0.09), in: .rect(cornerRadius: Theme.Radius.large))
                AsyncButton(action: submit) {
                    Image(systemName: "arrow.up").font(.headline).foregroundStyle(.white).frame(width: 44, height: 44).background(Theme.brand, in: .circle)
                }
                .disabled(text.isEmpty || text.count > DirectMessage.maxLength).opacity(text.isEmpty ? 0.4 : 1)
                .accessibilityLabel("보내기")
            }
            if text.count > DirectMessage.maxLength { InlineError(message: "\(DirectMessage.maxLength)자까지 보낼 수 있어요. 지금 \(text.count)자예요.") }
        }
        .padding(.horizontal, 16).padding(.vertical, 10).bottomBar()
    }

    private func submit() async {
        do {
            try await send(text)
            draft = ""
        } catch {
            router.say(error)
        }
    }
}
