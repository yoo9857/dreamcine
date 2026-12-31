import SwiftUI

struct WatchContent: View {
    let ref: EpisodeRef
    let player: PlayerModel
    let model: WatchModel
    let comments: CommentsModel

    @Environment(EngagementStore.self) private var engagement
    @Environment(PlayerPool.self) private var players
    @Environment(Preferences.self) private var preferences
    @State private var hasStarted = false
    @Environment(\.scenePhase) private var scenePhase
    @State private var available = CGSize(width: 400, height: 800)

    private var title: String { model.reference.title ?? "" }
    private var isLandscapePhone: Bool { available.width > available.height && available.height < 500 }

    var body: some View {
        VStack(spacing: 0) {
            PlayerStage(player: player, thumbUrl: ref.thumbUrl, title: title, next: model.next, creator: model.creator)
                .overlay { if isRestricted { AudienceBarrier() } }
                .frame(maxWidth: .infinity).frame(height: stageHeight).background(.black)
            if !isLandscapePhone {
                ScrollView { information.frame(maxWidth: 760).frame(maxWidth: .infinity) }
                    .scrollDismissesKeyboard(.interactively)
                    .safeAreaInset(edge: .bottom) { if model.phase == .loaded, !isClosed { CommentComposer(model: comments) } }
            }
        }
        .background { AmbientBackground(url: ref.thumbUrl ?? model.reference.thumbUrl) }
        .onGeometryChange(for: CGSize.self, of: \.size) { available = $0 }
        .task {
            guard !hasStarted else { return }
            hasStarted = true
            await players.start(player, title: title)
        }
        .task { if model.episode == nil { await model.load() } }
        .onDisappear { player.leaveScreen() }
        .onChange(of: isRestricted, initial: true) { if isRestricted { player.pause() } }
        .onChange(of: scenePhase) { if scenePhase == .background { player.saveProgress() } }
    }

    /// 알림이나 링크로 바로 들어와도 고른 관람 연령을 지킨다.
    private var isRestricted: Bool { model.episode.map { !preferences.audience.allows($0.ageRating) } ?? false }
    private var isClosed: Bool { model.detail?.series.commentsOff ?? false }

    /// 폭에 맞추되 세로 영상이 화면을 다 차지하지는 않게 한다. 가로로 돌리면 영상만 남는다.
    private var stageHeight: CGFloat {
        if isLandscapePhone { return available.height }
        let ratio = max(ref.aspectRatio ?? player.playback?.aspectRatio ?? 16 / 9, 0.5)
        return min(available.width / ratio, available.height * 0.6)
    }

    @ViewBuilder private var information: some View {
        switch model.phase {
        case .loading: WatchSkeleton().padding(Theme.gutter)
        case .failed(let error): FailureView(error: error) { await model.load() }.padding(.top, 40)
        case .loaded:
            if let episode = model.episode {
                VStack(alignment: .leading, spacing: 26) {
                    EpisodeHeader(episode: episode, series: model.detail?.series)
                    ActionRow(episode: episode, series: model.detail?.series, creator: model.creator, player: player)
                    if let creator = model.creator { CreatorRow(creator: creator) }
                    EpisodeDescription(episode: episode)
                    if let detail = model.detail, detail.episodes.count > 1 { EpisodeShelf(detail: detail, current: episode.id, creator: model.creator) }
                    let suggestions = model.suggestions.filter(engagement.isVisible)
                    if !suggestions.isEmpty { suggestionShelf(suggestions) }
                    VStack(alignment: .leading, spacing: 18) {
                        Text(episode.commentCount > 0 ? "댓글 \(Format.count(episode.commentCount))" : "댓글").font(.title3.bold()).foregroundStyle(Theme.text).accessibilityAddTraits(.isHeader)
                        CommentList(model: comments, isClosed: isClosed)
                    }
                    .padding(.horizontal, Theme.gutter)
                }
                .padding(.vertical, 20)
            }
        }
    }

    private func suggestionShelf(_ items: [FeedItem]) -> some View {
        VStack(spacing: 14) {
            SectionHeader(title: "이어서 볼 만한 작품")
            Shelf { ForEach(items.prefix(10)) { WorkTile(item: $0, place: "next-\(ref.id)").frame(width: 210) } }
        }
    }
}

private struct WatchSkeleton: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            SkeletonBlock().frame(width: 240, height: 28)
            SkeletonBlock().frame(width: 160, height: 14)
            HStack { ForEach(0..<4, id: \.self) { _ in SkeletonBlock(radius: 16).frame(height: 64) } }.padding(.vertical, 8)
            RowSkeleton(count: 1)
        }
        .accessibilityElement(children: .ignore).accessibilityLabel("불러오는 중")
    }
}
