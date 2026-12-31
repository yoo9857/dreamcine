import SwiftUI

/// 광고를 끝까지 보고 포인트를 받는 버튼. 보너스 화면과 잠긴 회차가 함께 쓴다.
struct AdRewardButton<Label: View>: View {
    @ViewBuilder let label: Label
    @Environment(\.ads) private var ads
    @Environment(SessionStore.self) private var session
    @Environment(RewardsStore.self) private var store
    @Environment(Preferences.self) private var preferences
    @Environment(Router.self) private var router

    var body: some View {
        AsyncButton(action: watch) { label }.disabled(store.rewards?.ads.hasLeft != true).accessibilityIdentifier("watch-ad")
    }

    private func watch() async {
        guard let ads, let viewer = session.me?.id ?? (store.isDemo ? "demo" : nil) else { router.sheet = .signIn; return }
        let before = store.rewards?.ads.watchedToday ?? 0
        do {
            guard try await ads.show(for: viewer, audience: preferences.audience) else { router.say("끝까지 봐야 포인트를 받을 수 있어요."); return }
            let points = store.rewards?.ads.points ?? 0
            router.say(await store.waitForAdReward(after: before) ? "\(points)P를 받았어요." : "포인트는 확인되는 대로 들어와요.")
        } catch {
            router.say("지금은 볼 수 있는 광고가 없어요. 잠시 뒤에 다시 시도해 주세요.", isError: true)
        }
    }
}

extension RewardsStore {
    /// 광고로 포인트를 받는 길을 보여 줄 것인가. VIP 와 만 14세 미만일 수 있는 사람에게는 보이지 않는다.
    func offersAds(_ ads: (any RewardedAds)?, to audience: Audience) -> Bool {
        ads?.isConfigured == true && rewards?.ads.isAvailable == true && !isVip && !audience.mayBeUnderFourteen
    }
}
