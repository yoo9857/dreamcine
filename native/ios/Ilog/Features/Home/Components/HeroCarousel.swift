import SwiftUI

/// 화면 맨 위까지 꽉 차는 대표작. 옆으로 넘기고, 아래로 당기면 그림이 함께 늘어난다.
struct HeroCarousel: View {
    let items: [FeedItem]
    @Environment(PlayerPool.self) private var players
    @State private var current: String?

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(spacing: 0) {
                ForEach(items) { item in
                    HeroPage(item: item).containerRelativeFrame(.horizontal)
                }
            }
            .scrollTargetLayout()
        }
        .scrollTargetBehavior(.paging)
        .scrollPosition(id: $current)
        .scrollIndicators(.hidden)
        .scrollClipDisabled()
        .heroHeight()
        .overlay(alignment: .bottom) { if items.count > 1 { dots } }
        .sensoryFeedback(.selection, trigger: current)
        .task(id: current ?? items.first?.id) {
            // 옆으로 빠르게 넘기는 동안에는 받지 않는다.
            try? await Task.sleep(for: .milliseconds(400))
            guard !Task.isCancelled, let item = items.first(where: { $0.id == current }) ?? items.first else { return }
            await players.prepare(EpisodeRef(item, from: "hero"))
        }
    }

    private var dots: some View {
        HStack(spacing: 6) {
            ForEach(items) { item in
                let isCurrent = item.id == (current ?? items.first?.id)
                Capsule().fill(isCurrent ? Theme.text : Theme.text.opacity(0.3)).frame(width: isCurrent ? 20 : 6, height: 6)
            }
        }
        .animation(.snappy, value: current)
        .accessibilityHidden(true)
    }
}

private struct HeroPage: View {
    let item: FeedItem
    @Environment(Router.self) private var router
    @Environment(SessionStore.self) private var session
    @Environment(EngagementStore.self) private var engagement
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var ref: EpisodeRef { EpisodeRef(item, from: "hero") }

    var body: some View {
        RemoteImage(url: item.thumbUrl)
            .overlay {
                LinearGradient(stops: [.init(color: .black.opacity(0.45), location: 0), .init(color: .clear, location: 0.25), .init(color: .clear, location: 0.4),
                                       .init(color: Theme.background.opacity(0.8), location: 0.75), .init(color: Theme.background, location: 1)],
                               startPoint: .top, endPoint: .bottom)
            }
            .visualEffect { [reduceMotion] content, proxy in
                let pull = max(0, proxy.frame(in: .scrollView(axis: .vertical)).minY)
                return content.scaleEffect(reduceMotion || proxy.size.height == 0 ? 1 : 1 + pull / proxy.size.height, anchor: .bottom)
            }
            .overlay(alignment: .bottom) { details }
            .contentShape(.rect)
            .onTapGesture { router.open(.watch(ref)) }
            .zoomSource(ref.origin)
    }

    private var details: some View {
        VStack(spacing: 14) {
            Text(item.title)
                .font(.system(.largeTitle, weight: .heavy)).tracking(-0.5)
                .foregroundStyle(Theme.text).lineLimit(2).minimumScaleFactor(0.7).multilineTextAlignment(.center)
            Text(meta).font(.subheadline.weight(.medium)).foregroundStyle(Theme.secondary)
            HStack(spacing: 12) {
                Button { router.open(.watch(ref)) } label: { Label("재생", systemImage: "play.fill").frame(minWidth: 130) }
                    .buttonStyle(.primary).accessibilityLabel("\(item.title) 재생").accessibilityIdentifier("hero-play")
                LikeCircle(item: item)
            }
        }
        .padding(.horizontal, 28).padding(.bottom, 30)
        .frame(maxWidth: 560)
    }

    private var meta: String {
        var parts = [item.workType.label, item.creator.displayName]
        if let seconds = item.durationSec { parts.append(Format.duration(seconds)) }
        if let badge = item.ageRating.badge { parts.append("\(badge)세 이상") }
        return parts.joined(separator: " · ")
    }
}

private struct LikeCircle: View {
    let item: FeedItem
    @Environment(SessionStore.self) private var session
    @Environment(EngagementStore.self) private var engagement
    @Environment(Router.self) private var router

    var body: some View {
        let like = engagement.like(for: item.id, isOn: item.isLiked, count: item.likeCount)
        Button {
            Task { await MemberGate(session: session, router: router) { try await engagement.toggleLike(item.id, current: like) } }
        } label: {
            Image(systemName: like.isOn ? "heart.fill" : "heart")
                .font(.title3.weight(.semibold)).foregroundStyle(like.isOn ? Theme.brandBright : Theme.text)
                .contentTransition(.symbolEffect(.replace))
                .frame(width: 52, height: 52).background(.white.opacity(0.14), in: .circle)
        }
        .buttonStyle(.card)
        .sensoryFeedback(.success, trigger: like.isOn) { _, now in now }
        .accessibilityLabel(like.isOn ? "좋아요 취소" : "좋아요")
    }
}

struct HeroSkeleton: View {
    var body: some View {
        VStack(spacing: 14) {
            Spacer()
            SkeletonBlock().frame(width: 220, height: 34)
            SkeletonBlock().frame(width: 150, height: 16)
            SkeletonBlock(radius: 26).frame(width: 190, height: 52)
        }
        .padding(.bottom, 30).frame(maxWidth: .infinity)
        .background(LinearGradient(colors: [Theme.overlay, Theme.background], startPoint: .top, endPoint: .bottom))
        .heroHeight()
        .accessibilityElement(children: .ignore).accessibilityLabel("불러오는 중")
    }
}

private extension View {
    func heroHeight() -> some View { containerRelativeFrame(.vertical) { height, _ in min(max(height * 0.56, 380), 620) } }
}
