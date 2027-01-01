import SwiftUI

/// 앞부분을 다 본 회차를 여는 방법. 무료 편수, 포인트, 광고, VIP 순서로 권한다.
struct LockPanel: View {
    let player: PlayerModel
    /// 시청 화면은 보려고 들어온 곳이라 남은 무료 편수를 스스로 쓴다. 넘겨 보는 화면에서는 묻는다.
    var opensFreely = false

    @Environment(\.ads) private var ads
    @Environment(SessionStore.self) private var session
    @Environment(RewardsStore.self) private var store
    @Environment(PlayerPool.self) private var players
    @Environment(Preferences.self) private var preferences
    @Environment(Router.self) private var router
    @State private var isOpening = false

    private var free: Int { store.rewards?.freeEpisodesLeft ?? 0 }
    private var balance: Int { store.rewards?.balance ?? 0 }
    private var cost: Int { store.rewards?.episodeCost ?? 0 }

    var body: some View {
        if player.isLocked {
            VStack(spacing: 10) {
                if isOpening { ProgressView().controlSize(.large).tint(.white) } else { choices }
            }
            .padding(14).frame(maxWidth: .infinity, maxHeight: .infinity).background(.black.opacity(0.82))
            .accessibilityElement(children: .contain).accessibilityIdentifier("lock-panel")
            .task { if opensFreely, session.me != nil, free > 0 { await open() } }
            // 다른 화면에서 구독했으면 바로 이어진다.
            .onChange(of: store.isVip) { if store.isVip { Task { await player.refreshAccess() } } }
        }
    }

    @ViewBuilder private var choices: some View {
        Text(headline).font(.headline).foregroundStyle(.white).accessibilityIdentifier("lock-headline")
        Text(detail).font(.footnote).foregroundStyle(.white.opacity(0.75)).multilineTextAlignment(.center)
        HStack(spacing: 10) {
            main
            if store.offersVip { Button { router.sheet = .membership } label: { Label("VIP로 모두 보기", systemImage: "crown.fill") }.buttonStyle(.vip).accessibilityIdentifier("lock-vip") }
        }
        .padding(.top, 4)
    }

    private var headline: String {
        if session.me == nil { return "미리보기가 끝났어요" }
        if free > 0 { return "무료로 이어 볼 수 있어요" }
        return balance >= cost ? "포인트로 이어 볼 수 있어요" : "포인트가 \(cost - balance)P 모자라요"
    }

    private var detail: String {
        if session.me == nil { return "로그인하면 \(free)편을 무료로 볼 수 있어요." }
        if free > 0 { return "무료 \(free)편 남음" }
        if balance < cost, let ads = store.rewards?.adsUntilNextEpisode, store.offersAds(self.ads, to: preferences.audience) { return "광고 \(ads)번이면 1편을 볼 수 있어요" }
        return "1편 \(cost)P · 내 포인트 \(balance)P"
    }

    @ViewBuilder private var main: some View {
        if session.me == nil {
            Button("로그인") { router.sheet = .signIn }.buttonStyle(.chip(isSelected: true))
        } else if free > 0 || balance >= cost {
            Button(free > 0 ? "무료로 보기" : "\(cost)P로 보기") { Task { await open() } }.buttonStyle(.chip(isSelected: true)).accessibilityIdentifier("lock-open")
        } else if store.offersAds(ads, to: preferences.audience), store.rewards?.ads.hasLeft == true {
            AdRewardButton { Text("광고 보고 \(store.rewards?.ads.points ?? 0)P 받기") }.buttonStyle(.chip(isSelected: true))
        } else {
            Button("포인트 모으기") { router.tab = .bonus }.buttonStyle(.chip(isSelected: true))
        }
    }

    private func open() async {
        guard !isOpening else { return }
        isOpening = true
        defer { isOpening = false }
        do {
            guard let result = try await store.unlock(player.episodeID), result.isOpen else { return }
            players.forget(player.episodeID)
            player.unlock()
            if result.spent == .free { router.say("무료 시청 1편을 썼어요. \(result.rewards.freeEpisodesLeft)편 남았어요.") }
        } catch {
            router.say(error)
        }
    }
}
