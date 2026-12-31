import SwiftUI

/// 비어 있거나 로그인이 필요한 화면. 왜 비었는지와 다음에 할 일을 함께 보여 준다.
struct PromptView: View {
    let symbol: String
    let title: String
    let message: String
    var action: (title: String, run: () -> Void)?

    var body: some View {
        VStack(spacing: 10) {
            Image(systemName: symbol)
                .font(.system(size: 30, weight: .semibold)).foregroundStyle(Theme.brandBright)
                .frame(width: 76, height: 76).background(Theme.brand.opacity(0.16), in: .circle)
                .padding(.bottom, 8).accessibilityHidden(true)
            Text(title).font(.title3.bold()).foregroundStyle(Theme.text)
            Text(message).font(.subheadline).foregroundStyle(Theme.secondary)
            if let action { Button(action.title, action: action.run).buttonStyle(.primary).padding(.top, 12) }
        }
        .multilineTextAlignment(.center)
        .padding(.horizontal, 32).padding(.vertical, 40)
        .frame(maxWidth: .infinity)
    }
}
