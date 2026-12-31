import SwiftUI

struct SeriesView: View {
    let id: String
    let title: String?
    let creator: PublicUser?

    @Environment(\.api) private var api
    @Environment(SessionStore.self) private var session
    @Environment(WatchHistory.self) private var history
    @Environment(Router.self) private var router
    @State private var detail: SeriesDetail?
    @State private var error: APIError?

    var body: some View {
        ScrollView {
            if let detail {
                content(detail)
            } else if let error {
                FailureView(error: error, retry: load).frame(minHeight: 400)
            } else {
                VStack(alignment: .leading, spacing: 18) {
                    SkeletonBlock(radius: Theme.Radius.large).aspectRatio(16 / 9, contentMode: .fit)
                    SkeletonBlock().frame(width: 220, height: 28)
                    RowSkeleton(leading: .init(width: 120, height: 68), radius: Theme.Radius.small, count: 3)
                }
                .padding(Theme.gutter)
            }
        }
        .background { AmbientBackground(url: detail?.series.posterUrl) }
        .navigationTitle("").toolbarTitleDisplayMode(.inline)
        .toolbar {
            Menu("더보기", systemImage: "ellipsis") {
                if let link = Links.series(id) { ShareLink(item: link) }
                Button("시리즈 신고", systemImage: "flag") { router.sheet = session.me == nil ? .signIn : .report(.series(id: id)) }
            }
        }
        .refreshable { await load() }
        .task { if detail == nil { await load() } }
    }

    private func load() async {
        do {
            detail = try await api.send(.series(id))
            error = nil
        } catch {
            guard let failure = APIError.from(error) else { return }
            if detail == nil { self.error = failure } else { router.say(failure) }
        }
    }

    private func content(_ detail: SeriesDetail) -> some View {
        let series = detail.series
        return VStack(alignment: .leading, spacing: 24) {
            if let poster = series.posterUrl { Thumbnail(url: poster, rating: series.ageRating, radius: Theme.Radius.large) }
            VStack(alignment: .leading, spacing: 8) {
                Text(series.title).font(.largeTitle.bold()).tracking(-0.4).foregroundStyle(Theme.text)
                Text([series.workType.label, "\(series.episodeCount)화", series.isCompleted ? "완결" : "연재 중", "조회 \(Format.count(series.totalViews.value))회"].joined(separator: " · "))
                    .font(.subheadline).foregroundStyle(Theme.secondary)
                if let synopsis = series.synopsis, !synopsis.isEmpty { Text(synopsis).foregroundStyle(Theme.text).padding(.top, 4) }
            }
            if let start = detail.startingPoint(history) {
                Button { router.open(.watch(reference(start, in: series))) } label: {
                    Label(history.entry(for: start.id) == nil ? "첫 화부터 보기" : "\(start.number)화 이어보기", systemImage: "play.fill").frame(maxWidth: .infinity)
                }
                .buttonStyle(.primary)
            }
            LazyVStack(spacing: 18) {
                ForEach(detail.episodes) { episode in
                    EpisodeRow(episode: episode, ref: reference(episode, in: series), progress: history.entry(for: episode.id)?.progress)
                }
            }
        }
        .padding(Theme.gutter).frame(maxWidth: 760).frame(maxWidth: .infinity)
    }

    private func reference(_ episode: Episode, in series: Series) -> EpisodeRef {
        EpisodeRef(id: episode.id, title: episode.title, thumbUrl: episode.thumbUrl ?? series.posterUrl, aspectRatio: series.aspectRatio, creator: creator, origin: "series-\(episode.id)")
    }
}

private extension SeriesDetail {
    /// 보던 화가 있으면 그 화, 없으면 첫 화.
    @MainActor func startingPoint(_ history: WatchHistory) -> Episode? {
        let watched = history.entries.first { entry in entry.isResumable && episodes.contains { $0.id == entry.episodeID } }
        return episodes.first { $0.id == watched?.episodeID } ?? episodes.first
    }
}
