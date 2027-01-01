import StoreKit
import SwiftUI

struct DeleteAccountView: View {
    @Environment(SessionStore.self) private var session
    @Environment(Router.self) private var router
    @Environment(RewardsStore.self) private var rewards
    @State private var password = ""
    @State private var reason = ""
    @State private var error: String?
    @State private var confirms = false
    @State private var isManaging = false

    private var isFromPlay: Bool { rewards.rewards?.vip.store == .playStore }
    /// 비밀번호 없이 만든 계정에는 묻지 않는다.
    private var needsPassword: Bool { session.me?.hasPassword ?? true }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                Text("정말 떠나시나요?").font(.title2.bold())
                Text("계정을 삭제하면 프로필과 활동 기록이 사라져요. 30일 안에는 메일로 보내 드리는 링크로 되돌릴 수 있고, 그 뒤에는 복구할 수 없어요.").foregroundStyle(Theme.secondary)
                if rewards.isVip {
                    VStack(alignment: .leading, spacing: 10) {
                        Label("VIP 구독은 따로 해지해야 해요", systemImage: "crown.fill").font(.headline).foregroundStyle(Theme.vip)
                        Text("구독은 \(isFromPlay ? "Google Play" : "App Store")가 관리해서, 계정을 지워도 결제는 멈추지 않아요. 먼저 해지해 주세요.").font(.subheadline).foregroundStyle(Theme.secondary)
                        if isFromPlay { Link("구독 관리", destination: Links.playSubscriptions).buttonStyle(.vip) } else { Button("구독 관리") { isManaging = true }.buttonStyle(.vip) }
                    }
                    .padding(16).frame(maxWidth: .infinity, alignment: .leading).background(Theme.elevated, in: .rect(cornerRadius: Theme.Radius.medium))
                }
                if needsPassword { PasswordField(text: $password) }
                InputField(title: "떠나는 이유 (선택)") { TextField("", text: $reason, axis: .vertical).lineLimit(2...5).padding(.vertical, 14) }
                InlineError(message: error)
                Button { confirms = true } label: { Text("계정 삭제").frame(maxWidth: .infinity) }.buttonStyle(.primary).disabled(needsPassword && password.isEmpty)
            }
            .padding(Theme.gutter).frame(maxWidth: 520).frame(maxWidth: .infinity)
        }
        .foregroundStyle(Theme.text).background(Theme.background)
        .navigationTitle("계정 삭제").toolbarTitleDisplayMode(.inline)
        .manageSubscriptionsSheet(isPresented: $isManaging)
        .confirmationDialog("정말 삭제할까요?", isPresented: $confirms, titleVisibility: .visible) {
            Button("계정 삭제", role: .destructive) { Task { await delete() } }
        }
    }

    private func delete() async {
        let note = String(reason.trimmingCharacters(in: .whitespacesAndNewlines).prefix(500))
        do {
            try await session.deleteAccount(password: needsPassword ? password : nil, reason: note.isEmpty ? nil : note)
            router.popToRoot()
            router.say("삭제를 접수했어요. 되돌리는 방법은 메일로 보냈어요.")
        } catch {
            self.error = APIError.from(error)?.userMessage
        }
    }
}
