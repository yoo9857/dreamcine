import SwiftUI

/// VIP 를 알리는 칸. 어두운 바탕에 금빛 테두리로 다른 칸과 격을 달리한다.
struct VipBanner: View {
    let vip: VipStatus
    @Environment(Router.self) private var router
    @Environment(VipStore.self) private var store

    var body: some View {
        Button { router.sheet = .membership } label: {
            VStack(alignment: .leading, spacing: 14) {
                HStack(spacing: 12) {
                    Image(systemName: "crown.fill").font(.title3).foregroundStyle(.black).frame(width: 44, height: 44).background(Theme.vipGradient, in: .circle)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(vip.isActive ? "VIP 이용 중" : "ilog VIP").font(.title3.weight(.heavy)).foregroundStyle(Theme.vipGradient)
                        Text(detail).font(.footnote).foregroundStyle(Theme.secondary).lineLimit(1).minimumScaleFactor(0.8)
                    }
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Theme.vip)
                }
                if !vip.isActive {
                    HStack(spacing: 0) {
                        benefit("infinity", "무제한"); benefit("nosign", "광고 없음"); benefit("arrow.down.circle.fill", "다운로드"); benefit("play.tv.fill", "1080p")
                    }
                }
            }
            .padding(18)
            .background(LinearGradient(colors: [Color(hex: 0x2A2115), Color(hex: 0x14110D)], startPoint: .topLeading, endPoint: .bottomTrailing), in: .rect(cornerRadius: 24))
            .overlay { RoundedRectangle(cornerRadius: 24).strokeBorder(Theme.vipGradient.opacity(0.55)) }
        }
        .buttonStyle(.card).accessibilityElement(children: .combine).accessibilityIdentifier("vip-card")
        .task { await store.load() }
    }

    private func benefit(_ symbol: String, _ text: String) -> some View {
        VStack(spacing: 5) {
            Image(systemName: symbol).font(.body.weight(.semibold)).foregroundStyle(Theme.vip).frame(height: 20)
            Text(text).font(.caption2.weight(.semibold)).foregroundStyle(Theme.secondary)
        }
        .frame(maxWidth: .infinity)
    }

    private var detail: String {
        guard vip.isActive else { return store.monthly.map { "월 \($0.displayPrice)로 포인트 없이 전부" } ?? "포인트 없이 모든 작품을 봐요" }
        guard let end = vip.expiresAt else { return "모든 혜택을 쓰고 있어요" }
        let day = end.formatted(.dateTime.year().month().day().locale(.korean))
        return vip.willRenew ? "\(day)에 자동으로 이어져요" : "\(day)까지 쓸 수 있어요"
    }
}
