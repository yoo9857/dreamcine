import SwiftUI

struct EpisodeRow: View {
    let episode: Episode
    let ref: EpisodeRef
    let progress: Double?

    var body: some View {
        NavigationLink(value: Route.watch(ref)) {
            HStack(spacing: 14) {
                Thumbnail(url: ref.thumbUrl, rating: episode.ageRating, progress: progress, radius: Theme.Radius.small).frame(width: 132).zoomSource(ref.origin)
                VStack(alignment: .leading, spacing: 4) {
                    Text("\(episode.number)화").font(.caption.weight(.semibold)).foregroundStyle(Theme.brandBright)
                    Text(episode.title).font(.headline).foregroundStyle(Theme.text).lineLimit(2).multilineTextAlignment(.leading)
                    if let date = episode.publishedAt { Text(Format.relative(date)).font(.footnote).foregroundStyle(Theme.muted) }
                }
                Spacer(minLength: 0)
            }
        }
        .buttonStyle(.card)
        .accessibilityElement(children: .combine)
    }
}
