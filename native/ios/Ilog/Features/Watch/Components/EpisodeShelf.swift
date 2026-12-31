import SwiftUI

struct EpisodeShelf: View {
    let detail: SeriesDetail
    let current: String
    let creator: PublicUser?
    @Environment(Router.self) private var router

    var body: some View {
        VStack(spacing: 14) {
            SectionHeader(title: "회차 \(detail.episodes.count)개",
                          action: ("모두 보기", { router.open(.series(id: detail.series.id, title: detail.series.title, creator: creator)) }))
            Shelf {
                ForEach(detail.episodes) { episode in
                    WorkTile(ref: EpisodeRef(id: episode.id, title: episode.title, thumbUrl: episode.thumbUrl ?? detail.series.posterUrl, aspectRatio: detail.series.aspectRatio,
                                             creator: creator, origin: "episode-\(episode.id)"),
                             title: episode.title, caption: episode.id == current ? "지금 보는 중" : "\(episode.number)화")
                        .frame(width: 180).disabled(episode.id == current).opacity(episode.id == current ? 0.6 : 1)
                }
            }
        }
    }
}
