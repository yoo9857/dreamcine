import SwiftUI

/// 순위 숫자와 포스터를 겹쳐 놓은 인기 줄. 무엇이 앞서는지 글을 읽지 않아도 보인다.
struct RankShelf: View {
    let items: [FeedItem]

    var body: some View {
        VStack(spacing: 14) {
            SectionHeader(title: "지금 인기 순위")
            Shelf(spacing: 6) { ForEach(Array(items.enumerated()), id: \.element.id) { index, item in RankTile(rank: index + 1, item: item) } }
        }
    }
}

private struct RankTile: View {
    let rank: Int
    let item: FeedItem

    var body: some View {
        let ref = EpisodeRef(item, from: "rank")
        NavigationLink(value: Route.watch(ref)) {
            HStack(alignment: .bottom, spacing: -16) {
                Text("\(rank)").font(.system(size: 104, weight: .black, design: .rounded)).tracking(-8).monospacedDigit()
                    .foregroundStyle(LinearGradient(colors: rank <= 3 ? [Theme.brandBright, Theme.brand.opacity(0.35)] : [.white.opacity(0.75), .white.opacity(0.15)], startPoint: .top, endPoint: .bottom))
                    .frame(height: 92, alignment: .bottom).fixedSize()
                Color.clear.frame(width: 118, height: 160)
                    .overlay { RemoteImage(url: item.thumbUrl) }
                    .overlay { LinearGradient(colors: [.clear, .black.opacity(0.85)], startPoint: .init(x: 0.5, y: 0.45), endPoint: .bottom) }
                    .overlay(alignment: .bottomLeading) {
                        VStack(alignment: .leading, spacing: 3) {
                            Text(item.title).font(.subheadline.weight(.bold)).foregroundStyle(.white).lineLimit(2).multilineTextAlignment(.leading)
                            HStack(spacing: 5) { Text(item.workType.label); LikeCount(item: item) }.font(.caption2.weight(.semibold)).foregroundStyle(.white.opacity(0.8))
                        }
                        .padding(10)
                    }
                    .clipShape(.rect(cornerRadius: 14))
                    .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(.white.opacity(0.12)) }
                    .zoomSource(ref.origin)
            }
        }
        .buttonStyle(.card)
        .accessibilityElement(children: .ignore).accessibilityLabel("인기 \(rank)위, \(item.title)").accessibilityAddTraits(.isButton).accessibilityIdentifier("rank-\(rank)")
    }
}
