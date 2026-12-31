import SwiftUI

struct InputField<Content: View, Accessory: View>: View {
    let title: String
    var hint: String?
    var error: String?
    @ViewBuilder let content: Content
    /// 칸 안 오른쪽에 놓는 버튼. 칸의 이름을 물려받지 않고 자기 이름으로 읽힌다.
    @ViewBuilder let accessory: Accessory
    @FocusState private var isFocused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.secondary)
            HStack(spacing: 0) {
                content.focused($isFocused).accessibilityLabel(title)
                accessory
            }
            .padding(.horizontal, 16).frame(minHeight: 54)
            .background(Color.white.opacity(0.07), in: .rect(cornerRadius: Theme.Radius.medium))
            .overlay { RoundedRectangle(cornerRadius: Theme.Radius.medium).stroke(border, lineWidth: isFocused ? 1.5 : 1) }
            .animation(.easeOut(duration: 0.15), value: isFocused)
            if let error { InlineError(message: error) } else if let hint { Text(hint).font(.footnote).foregroundStyle(Theme.muted) }
        }
    }

    private var border: Color { error != nil ? Theme.danger : isFocused ? Theme.text : .white.opacity(0.12) }
}

extension InputField where Accessory == EmptyView {
    init(title: String, hint: String? = nil, error: String? = nil, @ViewBuilder content: () -> Content) {
        self.init(title: title, hint: hint, error: error, content: content, accessory: { EmptyView() })
    }
}

/// 입력한 비밀번호를 확인할 수 있는 칸.
struct PasswordField: View {
    var hint: String?
    var error: String?
    @Binding var text: String
    var contentType: UITextContentType = .password
    @State private var isVisible = false

    var body: some View {
        InputField(title: "비밀번호", hint: hint, error: error) {
            Group {
                if isVisible { TextField("", text: $text) } else { SecureField("", text: $text) }
            }
            .textContentType(contentType).textInputAutocapitalization(.never).autocorrectionDisabled()
        } accessory: {
            Button { isVisible.toggle() } label: {
                Image(systemName: isVisible ? "eye.slash" : "eye").foregroundStyle(Theme.muted).frame(width: 44, height: 44)
            }
            .accessibilityLabel(isVisible ? "비밀번호 숨기기" : "비밀번호 보기").padding(.trailing, -12)
        }
    }
}
