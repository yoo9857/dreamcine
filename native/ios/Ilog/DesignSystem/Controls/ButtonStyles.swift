import SwiftUI

struct PrimaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .foregroundStyle(.white)
            .padding(.horizontal, 24)
            .frame(minHeight: 52)
            .background(Theme.brand, in: .capsule)
            .opacity(isEnabled ? 1 : 0.4)
            .modifier(PressEffect(isPressed: configuration.isPressed))
    }
}

struct QuietButtonStyle: ButtonStyle {
    var isSelected = false

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(isSelected ? Theme.background : Theme.text)
            .padding(.horizontal, 16)
            .frame(minHeight: 44)
            .background(isSelected ? Theme.text : Color.white.opacity(0.1), in: .capsule)
            .modifier(PressEffect(isPressed: configuration.isPressed))
    }
}

struct VipButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.subheadline.weight(.bold)).foregroundStyle(.black).padding(.horizontal, 16).frame(minHeight: 44)
            .background(Theme.vipGradient, in: .capsule).opacity(isEnabled ? 1 : 0.5).modifier(PressEffect(isPressed: configuration.isPressed))
    }
}

/// 카드처럼 큰 면을 누를 때. 색은 그대로 두고 살짝 눌린다.
struct CardButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.contentShape(.rect).modifier(PressEffect(isPressed: configuration.isPressed))
    }
}

private struct PressEffect: ViewModifier {
    let isPressed: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .scaleEffect(isPressed && !reduceMotion ? 0.97 : 1)
            .opacity(isPressed ? 0.85 : 1)
            .animation(.snappy(duration: 0.18), value: isPressed)
    }
}

extension ButtonStyle where Self == PrimaryButtonStyle { static var primary: PrimaryButtonStyle { .init() } }
extension ButtonStyle where Self == QuietButtonStyle {
    static var quiet: QuietButtonStyle { .init() }
    static func chip(isSelected: Bool) -> QuietButtonStyle { .init(isSelected: isSelected) }
}
extension ButtonStyle where Self == VipButtonStyle { static var vip: VipButtonStyle { .init() } }
extension ButtonStyle where Self == CardButtonStyle { static var card: CardButtonStyle { .init() } }
