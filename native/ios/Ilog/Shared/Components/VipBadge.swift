import SwiftUI

/// 구독 중이라는 표시. 돈으로 사는 것이라 인증(신원)이나 등급(활동)과 모양을 다르게 한다.
struct VipBadge: View {
    var body: some View {
        Label("VIP", systemImage: "crown.fill").labelStyle(.titleAndIcon).font(.caption2.weight(.heavy))
            .foregroundStyle(.black).padding(.horizontal, 7).padding(.vertical, 2.5)
            .background(Theme.vipGradient, in: .capsule).fixedSize()
            .accessibilityElement(children: .ignore).accessibilityLabel("VIP 회원")
    }
}
