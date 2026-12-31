import SwiftUI

struct EpisodeHeader: View {
    let episode: Episode
    let series: Series?

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let notice = episode.status.notice {
                Label(notice, systemImage: "lock.fill").font(.footnote.weight(.semibold)).foregroundStyle(Theme.danger)
            }
            if let series, series.title != episode.title {
                NavigationLink(value: Route.series(id: series.id, title: series.title, creator: nil)) {
                    Text("\(series.title) \(episode.number)화").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.brandBright)
                }
            }
            Text(episode.title).font(.title.bold()).tracking(-0.3).foregroundStyle(Theme.text).accessibilityAddTraits(.isHeader)
            Text(caption).font(.subheadline).foregroundStyle(Theme.secondary)
        }
        .padding(.horizontal, Theme.gutter)
    }

    private var caption: String {
        var parts: [String] = []
        if let series { parts.append(series.workType.label) }
        parts.append("조회 \(Format.count(episode.viewCount.value))회")
        if let date = episode.publishedAt { parts.append(Format.relative(date)) }
        if let badge = episode.ageRating.badge { parts.append("\(badge)세 이상") }
        return parts.joined(separator: " · ")
    }
}
