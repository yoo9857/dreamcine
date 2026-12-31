import Foundation
import Observation

/// 영상 아래에 보이는 정보. 재생과 따로 불러오므로 이쪽이 실패해도 영상은 나온다.
@MainActor @Observable
final class WatchModel {
    enum Phase: Equatable { case loading, loaded, failed(APIError) }

    private(set) var phase: Phase = .loading
    private(set) var episode: Episode?
    private(set) var detail: SeriesDetail?
    private(set) var creator: PublicUser?
    private(set) var suggestions: [FeedItem] = []

    private let ref: EpisodeRef
    private let api: APIClient

    init(ref: EpisodeRef, api: APIClient) {
        self.ref = ref
        creator = ref.creator
        self.api = api
    }

    /// 들어올 때 알던 것에 새로 알게 된 것을 채운 값. 시청 기록에 이대로 남는다.
    var reference: EpisodeRef {
        EpisodeRef(id: ref.id, title: episode?.title ?? ref.title, thumbUrl: ref.thumbUrl ?? episode?.thumbUrl ?? detail?.series.posterUrl,
                   aspectRatio: ref.aspectRatio ?? detail?.series.aspectRatio, creator: creator)
    }

    func load() async {
        async let more = try? api.send(.feed(.popular, cursor: nil))
        do {
            let episode = try await api.send(.episode(ref.id))
            self.episode = episode
            detail = try await api.send(.series(episode.seriesId))
            phase = .loaded
        } catch {
            guard let failure = APIError.from(error) else { return }
            // 에피소드를 이미 받았다면 시리즈 정보 없이도 보여준다.
            phase = episode == nil ? .failed(failure) : .loaded
        }
        if creator == nil, let series = detail?.series { creator = await findCreator(of: series) }
        suggestions = (await more)?.items.filter { $0.id != ref.id && $0.series.id != episode?.seriesId } ?? []
    }

    /// 링크나 알림으로 들어오면 크리에이터를 모른다. 상세 API 에 없는 정보라 검색으로 찾는다.
    private func findCreator(of series: Series) async -> PublicUser? {
        guard let page = try? await api.send(.search(String(series.title.prefix(50)), kind: .series, cursor: nil)) else { return nil }
        for case .series(let hit) in page.items where hit.id == series.id { return hit.creator }
        return nil
    }

    var next: Episode? {
        guard let episode, let episodes = detail?.episodes, let index = episodes.firstIndex(where: { $0.id == episode.id }) else { return nil }
        return episodes[(index + 1)...].first
    }
}
