import SwiftUI

/// 포인트를 모으고 쓰는 곳. 한 화면에서 오늘 할 일이 모두 보이게 한다.
/// 서버에서 포인트 제도를 켜지 않았으면 활동 등급만 보여 준다.
struct BonusView: View {
    @Environment(SessionStore.self) private var session
    @Environment(Router.self) private var router
    @Environment(Preferences.self) private var preferences
    @Environment(RewardsStore.self) private var store
    @Environment(\.ads) private var ads
    @State private var isSpinning = false

    var body: some View {
        ScrollView {
            Group {
                if let rewards = store.rewards { points(rewards) } else if store.hasAnswered { TierGuide() } else { BonusSkeleton() }
            }
            .padding(.top, 4).padding(.bottom, 32).frame(maxWidth: 640).frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
        .background { BonusBackdrop(isVip: store.isVip) }
        .mainTopBar("보너스")
        .refreshable { await store.refresh() }
        .task { await store.refresh() }
        .sheet(isPresented: $isSpinning) { if let roulette = store.rewards?.roulette { RouletteSheet(roulette: roulette, isOpenToAll: store.isDemo) } }
    }

    private func points(_ rewards: Rewards) -> some View {
        VStack(spacing: 14) {
            PointHero(rewards: rewards, isMember: session.me != nil || store.isDemo)
            AttendanceCard(attendance: rewards.boostedAttendance, isOpenToAll: store.isDemo)
            MissionCard(rewards: rewards, isOpenToAll: store.isDemo)
            // 돌려서 뽑는 놀이는 어린 이용자에게 권하지 않는다.
            let hasRoulette = !preferences.audience.mayBeUnderFourteen
            let hasAds = store.offersAds(ads, to: preferences.audience)
            if hasRoulette || hasAds {
                HStack(spacing: 14) {
                    if hasRoulette { RouletteTile(roulette: rewards.roulette) { isSpinning = true } }
                    if hasAds { AdTile(rewards: rewards) }
                }
                .frame(minHeight: 176).fixedSize(horizontal: false, vertical: true)
            }
            if rewards.vip.isActive || store.offersVip { VipBanner(vip: rewards.vip) }
            tierRow
            VStack(spacing: 2) {
                if store.isDemo { Text("체험판 · 이 기기에서만 쌓이는 연습용 포인트예요").foregroundStyle(Theme.vip) }
                Text("1편은 \(rewards.episodeCost)P예요. 포인트는 현금이나 상품으로 바꿀 수 없어요.")
                if hasAds { Link("부적절한 광고 신고하기", destination: Links.reportAd).underline().frame(minHeight: 36) }
            }
            .font(.caption).foregroundStyle(Theme.muted).multilineTextAlignment(.center).padding(.top, 6)
        }
        .padding(.horizontal, 16)
    }

    private var tierRow: some View {
        Button { router.open(.tierGuide) } label: {
            HStack(spacing: 14) {
                Image(systemName: "rosette").font(.title3).foregroundStyle(Theme.brandBright).frame(width: 44, height: 44).background(Theme.brand.opacity(0.16), in: .circle)
                VStack(alignment: .leading, spacing: 2) {
                    Text("활동 점수와 등급").font(.headline).foregroundStyle(Theme.text)
                    Text("보고, 남기고, 좋아하면 올라가요").font(.footnote).foregroundStyle(Theme.muted)
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Theme.muted)
            }
            .bonusCard(padding: 16)
        }
        .buttonStyle(.card).accessibilityElement(children: .combine).accessibilityIdentifier("tier-guide")
    }
}

/// 실제 화면과 같은 자리에 놓여, 내용이 들어올 때 아무것도 밀리지 않는다.
private struct BonusSkeleton: View {
    var body: some View {
        VStack(spacing: 14) {
            HStack { VStack(alignment: .leading, spacing: 12) { SkeletonBlock().frame(width: 80, height: 14); SkeletonBlock().frame(width: 150, height: 48); SkeletonBlock().frame(width: 130, height: 14) }; Spacer(); SkeletonBlock(radius: 46).frame(width: 92, height: 92) }.padding(6)
            SkeletonBlock(radius: 24).frame(height: 196)
            HStack(spacing: 14) { SkeletonBlock(radius: 24); SkeletonBlock(radius: 24) }.frame(height: 176)
            SkeletonBlock(radius: 24).frame(height: 132)
        }
        .padding(.horizontal, 16).accessibilityElement(children: .ignore).accessibilityLabel("불러오는 중")
    }
}
