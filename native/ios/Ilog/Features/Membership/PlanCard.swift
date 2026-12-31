import StoreKit
import SwiftUI

/// 월간과 연간. 가격과 할인율은 모두 App Store 가 준 값에서 나온다.
struct PlanCard: View {
    let product: Product
    let isYearly: Bool
    let saving: Int?
    let isSelected: Bool
    let onSelect: () -> Void

    var body: some View {
        Button(action: onSelect) {
            HStack(spacing: 14) {
                Image(systemName: isSelected ? "checkmark.circle.fill" : "circle").font(.title3).foregroundStyle(isSelected ? AnyShapeStyle(Theme.vipGradient) : AnyShapeStyle(Theme.muted))
                VStack(alignment: .leading, spacing: 3) {
                    HStack(spacing: 8) {
                        Text(isYearly ? "연간" : "월간").font(.headline).foregroundStyle(Theme.text)
                        if let saving, isYearly { Text("\(saving)% 할인").font(.caption.weight(.heavy)).foregroundStyle(.black).padding(.horizontal, 8).padding(.vertical, 3).background(Theme.vipGradient, in: .capsule) }
                    }
                    if isYearly { Text("한 달에 \((product.price / 12).formatted(product.priceFormatStyle))꼴").font(.footnote).foregroundStyle(Theme.muted) }
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 2) {
                    Text(product.displayPrice).font(.title3.weight(.heavy)).foregroundStyle(Theme.text)
                    Text(isYearly ? "매년" : "매월").font(.caption).foregroundStyle(Theme.muted)
                }
            }
            .padding(16).frame(minHeight: 78)
            .background(.white.opacity(isSelected ? 0.1 : 0.05), in: .rect(cornerRadius: 18))
            .overlay { RoundedRectangle(cornerRadius: 18).strokeBorder(isSelected ? AnyShapeStyle(Theme.vipGradient) : AnyShapeStyle(Theme.line), lineWidth: isSelected ? 2 : 1) }
        }
        .buttonStyle(.card).accessibilityElement(children: .combine).accessibilityAddTraits(isSelected ? .isSelected : []).accessibilityIdentifier(isYearly ? "plan-yearly" : "plan-monthly")
    }
}
