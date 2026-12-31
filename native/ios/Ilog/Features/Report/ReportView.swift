import SwiftUI

struct ReportView: View {
    let target: ReportTarget
    @Environment(\.api) private var api
    @Environment(\.dismiss) private var dismiss
    @Environment(Router.self) private var router
    @State private var reason: ReportReason?
    @State private var detail = ""
    @State private var error: String?

    var body: some View {
        NavigationStack {
            Form {
                Section("신고 이유") {
                    ForEach(ReportReason.allCases) { option in
                        Button { reason = option } label: {
                            HStack {
                                Text(option.label).foregroundStyle(Theme.text)
                                Spacer()
                                if reason == option { Image(systemName: "checkmark").foregroundStyle(Theme.brandBright) }
                            }
                        }
                        .accessibilityAddTraits(reason == option ? .isSelected : [])
                    }
                }
                Section("자세한 내용 (선택)") {
                    TextField("운영팀이 확인하는 데 도움이 될 내용을 적어 주세요", text: $detail, axis: .vertical).lineLimit(3...8)
                }
                InlineError(message: error)
            }
            .navigationTitle("신고")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("닫기") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { AsyncButton("보내기", action: submit).disabled(reason == nil) }
            }
        }
    }

    private func submit() async {
        guard let reason else { return }
        let text = String(detail.trimmingCharacters(in: .whitespacesAndNewlines).prefix(1000))
        do {
            _ = try await api.send(.report(target, reason: reason, detail: text.isEmpty ? nil : text))
            dismiss()
            router.say("신고를 접수했어요. 운영팀이 확인할게요.")
        } catch {
            self.error = APIError.from(error)?.userMessage
        }
    }
}
