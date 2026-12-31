import SwiftUI

/// 선반과 작은 격자에 놓이는 작품 한 칸.
struct WorkTile: View {
    let ref: EpisodeRef
    let title: String
    let caption: String
    var duration: Int?
    var rating: AgeRating = .all
    var progress: Double?
    var ratio: CGFloat = 16 / 9
    /// 인기 배지와 좋아요 수를 보여 줄 작품.
    var signals: FeedItem?

    var body: some View {
        NavigationLink(value: Route.watch(ref)) {
            VStack(alignment: .leading, spacing: 8) {
                Thumbnail(url: ref.thumbUrl, ratio: ratio, duration: duration, rating: rating, progress: progress).zoomSource(ref.origin)
                    .overlay(alignment: .topLeading) { if let signals { PopularBadge(id: signals.id, isCompact: true).padding(8) } }
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.text).lineLimit(1)
                    HStack(spacing: 7) {
                        Text(caption).lineLimit(1)
                        if let signals { LikeCount(item: signals).fontWeight(.semibold).foregroundStyle(Theme.secondary).fixedSize() }
                    }
                    .font(.caption).foregroundStyle(Theme.muted)
                }
            }
        }
        .buttonStyle(.card)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(title), \(caption)")
        .accessibilityAddTraits(.isButton)
    }
}

extension WorkTile {
    init(item: FeedItem, place: String, ratio: CGFloat = 16 / 9, showsSignals: Bool = false) {
        self.init(ref: EpisodeRef(item, from: place), title: item.title, caption: item.creator.displayName,
                  duration: item.durationSec, rating: item.ageRating, ratio: ratio, signals: showsSignals ? item : nil)
    }

    init(entry: HistoryEntry, place: String) {
        let left = Format.duration(max(0, entry.duration - entry.position))
        self.init(ref: EpisodeRef(entry, from: place), title: entry.title,
                  caption: entry.isResumable ? "\(left) 남음" : Format.relative(entry.watchedAt), progress: entry.isCompleted ? 1 : entry.progress)
    }
}
