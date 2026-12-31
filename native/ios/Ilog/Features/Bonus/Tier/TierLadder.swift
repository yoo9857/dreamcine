import SwiftUI

struct TierLadder: View {
    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(MemberTier.allCases.enumerated()), id: \.element) { index, tier in
                HStack(alignment: .top, spacing: 14) {
                    Image(systemName: tier.hasBadge ? "rosette" : "circle.dotted").font(.title3).foregroundStyle(tier.color).frame(width: 30).accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 4) {
                        HStack {
                            Text(tier.label).font(.headline).foregroundStyle(tier.color)
                            Spacer()
                            Text(index == 0 ? "시작 등급" : "\(TierPolicy.minimumPoints(tier).formatted(.number.locale(.korean)))점부터").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.text)
                        }
                        Text(benefit(tier)).font(.footnote).foregroundStyle(Theme.muted)
                    }
                }
                .padding(.vertical, 16)
                .overlay(alignment: .top) { if index > 0 { Theme.line.frame(height: 1).padding(.leading, 44) } }
                .accessibilityElement(children: .combine)
            }
        }
        .padding(.horizontal, 18).background(Theme.elevated, in: .rect(cornerRadius: Theme.Radius.large)).padding(.horizontal, 16)
    }

    private func benefit(_ tier: MemberTier) -> String {
        let share = TierPolicy.allowance(tier)
        let upload = "크리에이터는 1시간에 \(share.hourlyUploads)편, 시리즈 \(share.series)개까지"
        return tier.hasBadge ? "이름 옆 \(tier.label) 배지. \(upload)" : upload
    }
}
