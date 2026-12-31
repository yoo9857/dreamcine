import SwiftUI

/// 목록의 큰 카드. 그림은 작품으로, 얼굴은 채널로 이어진다.
struct FeedCard: View {
    let item: FeedItem
    let place: String
    @Environment(PlayerPool.self) private var players

    var body: some View {
        let ref = EpisodeRef(item, from: place)
        VStack(alignment: .leading, spacing: 12) {
            NavigationLink(value: Route.watch(ref)) {
                Thumbnail(url: item.thumbUrl, duration: item.durationSec, rating: item.ageRating).zoomSource(ref.origin)
                    .overlay(alignment: .topLeading) { PopularBadge(id: item.id, isCompact: true).padding(10) }
            }
            .buttonStyle(.card)
            .accessibilityLabel("\(item.title) 재생")
            .accessibilityIdentifier("card-\(item.id)")
            .task { await players.hint(item.id) }

            HStack(alignment: .top, spacing: 12) {
                NavigationLink(value: Route.creator(item.creator)) { Avatar(url: item.creator.avatarUrl, name: item.creator.displayName, size: 38) }
                    .accessibilityLabel("\(item.creator.displayName) 채널")
                VStack(alignment: .leading, spacing: 3) {
                    Text(item.title).font(.headline).foregroundStyle(Theme.text).lineLimit(2)
                    Text(item.caption).font(.footnote).foregroundStyle(Theme.muted).lineLimit(1)
                }
                Spacer(minLength: 0)
                LikeCount(item: item).font(.footnote.weight(.semibold)).foregroundStyle(Theme.secondary).padding(.top, 3)
            }
        }
    }
}

extension FeedItem {
    var caption: String { [creator.displayName, workType.label, Format.relative(publishedAt)].joined(separator: " · ") }
}
