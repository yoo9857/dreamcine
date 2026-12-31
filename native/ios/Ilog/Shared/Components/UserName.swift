import SwiftUI

/// 이름 옆의 인증과 등급은 어디서나 같은 규칙으로 그린다. 인증은 신원, 등급은 활동이다.
struct UserName: View {
    let user: PublicUser
    var font: Font = .headline

    var body: some View {
        HStack(spacing: 5) {
            Text(user.displayName).font(font).foregroundStyle(Theme.text).lineLimit(1)
            if user.isVerified == true {
                Image(systemName: "checkmark.seal.fill").font(.caption).foregroundStyle(Theme.brandBright).accessibilityLabel("인증됨")
            }
            if user.isVip == true { VipBadge() }
            if let tier = user.tier { TierBadge(tier: tier) }
        }
    }
}

struct TierBadge: View {
    let tier: MemberTier

    var body: some View {
        if tier.hasBadge {
            Text(tier.label)
                .font(.caption2.weight(.bold)).foregroundStyle(tier.color)
                .padding(.horizontal, 7).padding(.vertical, 2)
                .background(tier.color.opacity(0.16), in: .capsule)
                .accessibilityLabel("\(tier.label) 등급")
        }
    }
}

extension MemberTier {
    var color: Color {
        switch self {
        case .bronze: Theme.muted
        case .silver: Color(hex: 0xC8C8D4)
        case .gold: Color(hex: 0xE8B93F)
        case .platinum: Color(hex: 0x7FD4E8)
        case .diamond: Color(hex: 0xA78BFA)
        }
    }
}
