import SwiftUI

struct EditProfileView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(SessionStore.self) private var session
    @State private var name: String
    @State private var bio: String
    @State private var error: String?
    private let original: Me

    init(me: Me) {
        original = me
        _name = State(initialValue: me.displayName)
        _bio = State(initialValue: me.bio ?? "")
    }

    private var trimmedName: String { name.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var isChanged: Bool { trimmedName != original.displayName || bio != original.bio ?? "" }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 22) {
                    Avatar(url: original.avatarUrl, name: original.displayName, size: 96).padding(.vertical, 8)
                    InputField(title: "이름", hint: "다른 사람에게 보이는 이름이에요 (\(trimmedName.count)/40)", error: trimmedName.count > 40 ? "40자까지 쓸 수 있어요." : nil) {
                        TextField("", text: $name)
                    }
                    InputField(title: "소개", hint: "\(bio.count)/500", error: bio.count > 500 ? "500자까지 쓸 수 있어요." : nil) {
                        TextField("", text: $bio, axis: .vertical).lineLimit(4...10).padding(.vertical, 14)
                    }
                    InlineError(message: error)
                }
                .padding(Theme.gutter)
            }
            .background(Theme.background)
            .navigationTitle("프로필 수정").toolbarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("취소") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton("저장", action: save).disabled(!isChanged || !(1...40).contains(trimmedName.count) || bio.count > 500)
                }
            }
        }
        .interactiveDismissDisabled(isChanged)
    }

    private func save() async {
        do {
            try await session.updateProfile(displayName: trimmedName, bio: bio)
            dismiss()
        } catch {
            self.error = APIError.from(error)?.userMessage
        }
    }
}
