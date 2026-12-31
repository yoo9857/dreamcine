import SwiftUI

/// 이메일 가입과 Apple 가입이 함께 쓰는 칸.
struct MemberFields: View {
    @Bindable var draft: MemberDraft
    var failure: APIError?
    @FocusState private var isWritingBirthDate: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 22) {
            InputField(title: "이름", hint: "작품과 댓글에 보이는 이름", error: failure?.fields["displayName"] == nil ? nil : "이름을 확인해 주세요.") {
                TextField("", text: $draft.displayName).textContentType(.nickname).accessibilityIdentifier("name")
            }
            handle
            InputField(title: "생년월일", hint: "8자리 숫자. 관람 연령을 확인할 때만 써요.", error: isBirthDateWrong ? "생년월일 8자리를 확인해 주세요." : nil) {
                TextField("", text: $draft.birthDigits, prompt: Text("19950615").foregroundStyle(Theme.muted)).keyboardType(.numberPad).monospacedDigit().focused($isWritingBirthDate).accessibilityIdentifier("birth-date")
            }
            consents
        }
        .onChange(of: draft.birthDigits) {
            draft.birthDigits = String(draft.birthDigits.filter(\.isNumber).prefix(8))
            // 숫자 자판에는 완료 키가 없다. 다 적으면 내려서 아래의 동의 칸이 보이게 한다.
            if BirthDate.plain(from: draft.birthDigits) != nil { isWritingBirthDate = false }
        }
        .task(id: draft.wantedHandle) { await draft.lookUpHandle() }
    }

    private var isBirthDateWrong: Bool { draft.isBirthDateWrong || failure?.fields["birthDate"] != nil }
    private var isHandleTaken: Bool { draft.isChosenHandleTaken || failure?.code == .userHandleTaken }

    @ViewBuilder private var handle: some View {
        if draft.chosenHandle != nil {
            InputField(title: "아이디", hint: "영문 소문자, 숫자, 밑줄로 3~20자. 가입한 뒤에는 바꿀 수 없어요.", error: isHandleTaken ? "이미 쓰고 있거나 쓸 수 없는 아이디예요." : nil) {
                HStack(spacing: 2) {
                    Text("@").foregroundStyle(Theme.muted).accessibilityHidden(true)
                    TextField("", text: Binding { draft.chosenHandle ?? "" } set: { draft.chosenHandle = $0.lowercased() })
                        .textContentType(.username).textInputAutocapitalization(.never).autocorrectionDisabled().accessibilityIdentifier("handle")
                }
            }
        } else {
            HStack {
                VStack(alignment: .leading, spacing: 3) {
                    Text("아이디").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.secondary)
                    Text(draft.name.isEmpty ? "이름을 적으면 만들어져요" : draft.shownHandle.isEmpty ? "가입할 때 만들어 드려요" : "@\(draft.shownHandle)")
                        .foregroundStyle(draft.name.isEmpty ? Theme.muted : Theme.text).contentTransition(.opacity).accessibilityIdentifier("suggested-handle")
                }
                Spacer()
                Button("바꾸기") { draft.chosenHandle = draft.shownHandle }.font(.subheadline.weight(.semibold)).foregroundStyle(Theme.brandBright)
                    .frame(minWidth: 44, minHeight: 44).disabled(draft.name.isEmpty).accessibilityLabel("아이디 바꾸기").accessibilityIdentifier("edit-handle")
            }
        }
    }

    private var consents: some View {
        VStack(alignment: .leading, spacing: 6) {
            Toggle("이용약관과 개인정보 처리방침에 동의해요 (필수)", isOn: $draft.acceptsTerms).frame(minHeight: 52).accessibilityIdentifier("accept-terms")
            HStack(spacing: 20) {
                Link("이용약관", destination: Links.terms)
                Link("개인정보 처리방침", destination: Links.privacy)
            }
            .font(.footnote.weight(.semibold)).foregroundStyle(Theme.brandBright).frame(minHeight: 32)
            Toggle("소식을 메일로 받을게요 (선택)", isOn: $draft.acceptsMarketing).frame(minHeight: 52)
        }
        .font(.subheadline).tint(Theme.brand).foregroundStyle(Theme.text)
    }
}
