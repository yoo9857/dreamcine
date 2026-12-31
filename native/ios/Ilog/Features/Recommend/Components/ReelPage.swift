import SwiftUI

struct ReelPage: View {
    let entry: Recommendation
    let model: RecommendModel
    let insets: EdgeInsets

    @Environment(SessionStore.self) private var session
    @Environment(EngagementStore.self) private var engagement
    @Environment(Router.self) private var router
    @Environment(\.verticalSizeClass) private var verticalSize
    @State private var hearts = 0
    @State private var isScrubbing = false
    @State private var holding: Task<Void, Never>?

    private var item: FeedItem { entry.item }
    private var player: PlayerModel? { model.players[entry.id] }
    /// 휴대폰을 가로로 든 상태. 영상이 이미 화면을 채우므로 자리를 비켜 줄 필요가 없다.
    private var isShallow: Bool { verticalSize == .compact }
    /// 가로 작품이면 위쪽 빈 자리에 제목을 크게 놓는다.
    private var hasTopTitle: Bool { ratio > 1 && !isShallow }
    private var ratio: CGFloat { item.aspectRatio ?? 16 / 9 }

    var body: some View {
        ZStack {
            ReelBackdrop(url: item.thumbUrl)
            picture
            LinearGradient(stops: [.init(color: .black.opacity(0.45), location: 0), .init(color: .clear, location: 0.18), .init(color: .clear, location: 0.55), .init(color: .black.opacity(0.8), location: 1)],
                           startPoint: .top, endPoint: .bottom).allowsHitTesting(false)
            if let player, !player.isLocked { ReelStatus(player: player, title: item.title) }
            HeartBurst(trigger: hearts)
        }
        .contentShape(.rect)
        .onTapGesture(count: 2, perform: likeByDoubleTap)
        .onTapGesture { player?.togglePlay() }
        .onLongPressGesture(minimumDuration: 60, maximumDistance: 24, perform: {}, onPressingChanged: hold)
        .overlay(alignment: .top) {
            if hasTopTitle { ReelTitle(entry: entry, player: player).padding(.horizontal, 20).padding(.top, insets.top + 12).frame(maxWidth: 720).opacity(isScrubbing ? 0 : 1) }
        }
        .overlay(alignment: .bottom) { controls.padding(.bottom, insets.bottom + 6) }
        .onChange(of: player?.hasEnded) { if player?.hasEnded == true { model.advance(entry.id) } }
        .accessibilityElement(children: .contain)
        .accessibilityAction(named: "재생 또는 멈춤") { player?.togglePlay() }
    }

    /// 세로 작품은 화면을 가득 채우고, 가로 작품은 글과 겹치지 않는 자리에 원래 비율로 놓는다.
    @ViewBuilder private var picture: some View {
        if ratio < 0.7 {
            surface(fills: true)
        } else {
            VStack(spacing: 14) {
                surface(fills: false).aspectRatio(ratio, contentMode: .fit)
                if hasTopTitle { fullScreenButton }
            }
            .padding(.bottom, hasTopTitle ? 70 : 0)
        }
    }

    private func surface(fills: Bool) -> some View {
        ZStack {
            RemoteImage(url: item.thumbUrl)
            if let player {
                PlayerLayerView(player: player.player, fills: fills)
                if fills { LockPanel(player: player).frame(maxHeight: 210).clipShape(.rect(cornerRadius: 20)).padding(.horizontal, 20) } else { LockPanel(player: player) }
            }
        }
        .clipped()
        .overlay(alignment: .bottom) { if let player { ReelSubtitle(player: player).padding(.bottom, fills ? insets.bottom + 250 : 0) } }
    }

    private var fullScreenButton: some View {
        Button { if let player { FullScreenPlayerController.present(player.player) } } label: {
            Label("전체 화면", systemImage: "arrow.up.left.and.arrow.down.right").font(.footnote.weight(.semibold))
                .foregroundStyle(.white).padding(.horizontal, 14).frame(minHeight: 36).background(.white.opacity(0.16), in: .capsule)
                .frame(minHeight: 44).contentShape(.rect)
        }
        .buttonStyle(.card).disabled(player?.phase != .ready).accessibilityIdentifier("reel-fullscreen")
        .opacity(player?.isLocked == true ? 0 : 1).allowsHitTesting(player?.isLocked != true)
    }

    private var controls: some View {
        VStack(spacing: 10) {
            HStack(alignment: .bottom, spacing: 14) {
                ReelCaption(entry: entry, showsTitle: !hasTopTitle)
                Spacer(minLength: 0)
                ReelActions(item: item)
            }
            .opacity(isScrubbing ? 0 : 1)
            EpisodeBar(entry: entry, model: model).opacity(isScrubbing ? 0 : 1)
            if let player { ReelScrubber(player: player, isScrubbing: $isScrubbing).opacity(player.phase == .ready ? 1 : 0) }
        }
        .padding(.horizontal, 16).frame(maxWidth: 720)
        .animation(.easeOut(duration: 0.15), value: isScrubbing)
    }

    /// 잠깐 누른 것은 멈춤이고, 0.35초 넘게 누르고 있으면 2배속이다.
    private func hold(_ isPressing: Bool) {
        holding?.cancel()
        guard isPressing else { player?.setFast(false); return }
        holding = Task {
            try? await Task.sleep(for: .milliseconds(350))
            if !Task.isCancelled { player?.setFast(true) }
        }
    }

    private func likeByDoubleTap() {
        let like = engagement.like(for: item.id, isOn: item.isLiked, count: item.likeCount)
        Task {
            await MemberGate(session: session, router: router) {
                hearts += 1
                // 두 번 두드리기는 좋아요만 한다. 이미 눌렀다면 취소하지 않는다.
                if !like.isOn { try await engagement.toggleLike(item.id, current: like) }
            }
        }
    }
}

private struct HeartBurst: View {
    let trigger: Int
    var body: some View {
        Image(systemName: "heart.fill").font(.system(size: 110)).foregroundStyle(Theme.brandBright)
            .phaseAnimator([0, 1, 2], trigger: trigger) { view, phase in
                view.scaleEffect(phase == 1 ? 1 : 0.4).opacity(phase == 1 ? 1 : 0)
            } animation: { $0 == 1 ? .spring(duration: 0.3, bounce: 0.5) : .easeOut(duration: 0.3) }
            .allowsHitTesting(false).accessibilityHidden(true)
    }
}
