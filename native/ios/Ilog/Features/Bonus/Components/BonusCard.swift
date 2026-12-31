import SwiftUI

extension View {
    /// 보너스 화면의 모든 칸이 같은 면과 같은 선에 놓인다.
    func bonusCard(padding: CGFloat = 18) -> some View {
        self.padding(padding).frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.elevated, in: .rect(cornerRadius: 24))
            .overlay { RoundedRectangle(cornerRadius: 24).strokeBorder(.white.opacity(0.06)) }
    }
}

/// 화면 위쪽에 번지는 빛. VIP 는 금색이다.
struct BonusBackdrop: View {
    let isVip: Bool
    var body: some View {
        ZStack(alignment: .top) {
            Theme.background
            RadialGradient(colors: [(isVip ? Theme.vip : Theme.brand).opacity(isVip ? 0.28 : 0.42), .clear], center: .init(x: 0.2, y: 0), startRadius: 0, endRadius: 420).frame(height: 460)
        }
        .ignoresSafeArea()
        .animation(.easeOut(duration: 0.6), value: isVip)
    }
}

/// 카드 안의 작은 실행 버튼.
struct PillLabel: View {
    let text: String
    var isOn = true
    var body: some View {
        Text(text).font(.subheadline.weight(.bold)).lineLimit(1).minimumScaleFactor(0.8)
            .foregroundStyle(isOn ? .white : Theme.muted).padding(.horizontal, 14).frame(minHeight: 36)
            .background(isOn ? AnyShapeStyle(Theme.brand) : AnyShapeStyle(.white.opacity(0.08)), in: .capsule)
    }
}
