import SwiftUI

/// 인기 상위 작품 표시. 순위는 서버의 인기 피드 순서다.
struct PopularBadge: View {
    let id: String
    var isCompact = false
    @Environment(EngagementStore.self) private var engagement

    var body: some View {
        if let rank = engagement.popularRank(of: id) {
            Label("인기 \(rank)위", systemImage: "flame.fill")
                .labelStyle(.titleAndIcon)
                .font((isCompact ? Font.caption2 : .subheadline).weight(.heavy)).monospacedDigit().foregroundStyle(.white)
                .padding(.horizontal, isCompact ? 8 : 11).padding(.vertical, isCompact ? 4 : 6)
                .background(Theme.brand, in: .capsule)
                .shadow(color: .black.opacity(0.35), radius: 6, y: 2)
        }
    }
}

/// 좋아요 수. 아직 없으면 0 대신 자리를 비운다.
struct LikeCount: View {
    let item: FeedItem
    @Environment(EngagementStore.self) private var engagement

    var body: some View {
        let count = engagement.like(for: item.id, isOn: item.isLiked, count: item.likeCount).count
        if count > 0 {
            HStack(spacing: 4) { Image(systemName: "heart.fill"); Text(Format.count(count)).monospacedDigit() }
                .accessibilityElement(children: .ignore).accessibilityLabel("좋아요 \(count)개")
        }
    }
}
