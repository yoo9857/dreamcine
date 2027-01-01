import Foundation

/// 재생기를 만들 때 로그인 상태와 시청 기록을 늘 같은 방식으로 잇는다.
@MainActor
struct PlayerFactory {
    let api: APIClient
    let session: SessionStore
    let history: WatchHistory
    let activity: ActivityLog
    let rewards: RewardsStore
    let downloads: DownloadStore

    func make(for ref: EpisodeRef, describe: @escaping () -> EpisodeRef) -> PlayerModel {
        let player = PlayerModel(episodeID: ref.id, api: api, isSignedIn: { [session] in session.me != nil }, onWatched: recorder(for: ref.id, describe: describe))
        if rewards.isVip { player.warmSeconds = 12 }
        if rewards.canPlayDownloads { player.localFile = downloads.episode(ref.id)?.file }
        let isSamePerson = ownership()
        player.reporter.onActivity = { [activity, rewards, weak reporter = player.reporter] event in
            guard isSamePerson() else { return }
            activity.record(event)
            if case .watched(let seconds) = event { rewards.watched(ref.id, seconds: seconds, isFromHome: reporter?.isFromHome == true) }
        }
        return player
    }

    func recorder(for id: String, describe: @escaping () -> EpisodeRef) -> (WatchReporter.Watched) -> Void {
        let isSamePerson = ownership()
        return { [history] watched in
            guard isSamePerson() else { return }
            let known = describe()
            guard let title = known.title else { return }
            history.record(HistoryEntry(episodeID: id, title: title, thumbUrl: known.thumbUrl, aspectRatio: known.aspectRatio, creator: known.creator,
                                        position: watched.position, duration: watched.duration, isCompleted: watched.isCompleted, watchedAt: .now))
        }
    }

    /// 회원이 보던 것은 그 회원에게만 남긴다. 보는 도중 로그인이 풀리거나 다른 사람으로 바뀌면 더 기록하지 않는다.
    /// 비회원으로 보다가 로그인한 경우에는 보던 것을 그대로 이어 준다.
    private func ownership() -> () -> Bool {
        let viewer = session.me?.handle
        return { [session] in viewer == nil || viewer == session.me?.handle }
    }

    /// 이어볼 위치. 끝까지 본 영상은 처음부터 튼다.
    func resumePoint(for id: String) -> Double? {
        history.entry(for: id).flatMap { $0.isResumable ? Double($0.position) : nil }
    }
}
