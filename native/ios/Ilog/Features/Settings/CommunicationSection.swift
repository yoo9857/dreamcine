import SwiftUI

/// 누가 나에게 연락할 수 있는지. 바꾸는 즉시 저장하고, 실패하면 원래 값으로 돌아간다.
struct CommunicationSection: View {
    @Environment(\.api) private var api
    @Environment(Router.self) private var router
    @State private var policy: DmPolicy?

    var body: some View {
        Section {
            if let policy {
                Picker("메시지 받는 범위", selection: Binding(get: { policy }, set: save)) { ForEach(DmPolicy.allCases) { Text($0.label).tag($0) } }
            } else {
                LabeledContent("메시지 받는 범위") { ProgressView() }
            }
            LabeledContent("소식 메일") {
                HStack(spacing: 8) {
                    AsyncButton("받기") { await setMarketing(true) }
                    AsyncButton("받지 않기") { await setMarketing(false) }
                }
                .buttonStyle(.borderless).foregroundStyle(Theme.brandBright)
            }
        } header: {
            Text("연락")
        } footer: {
            Text("새 기능과 행사 소식을 메일로 받을지 정할 수 있어요.")
        }
        .task { if policy == nil { policy = (try? await api.send(.messagingPreference))?.dmPolicy ?? .everyone } }
    }

    private func save(_ next: DmPolicy) {
        let before = policy
        policy = next
        Task {
            do { policy = try await api.send(.updateMessaging(next)).dmPolicy } catch { policy = before; router.say(error) }
        }
    }

    /// 지금 값을 알려 주는 API 가 없어 스위치 대신 고르는 버튼으로 둔다.
    private func setMarketing(_ isOn: Bool) async {
        do {
            let saved = try await api.send(.updateMarketing(isOn))
            router.say(saved.marketing ? "소식 메일을 받아요." : "소식 메일을 받지 않아요.")
        } catch {
            router.say(error)
        }
    }
}
