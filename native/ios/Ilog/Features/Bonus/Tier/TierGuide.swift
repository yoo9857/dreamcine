import SwiftUI

/// 활동 점수가 쌓이는 방법과 등급의 혜택. 포인트와 다른 것이라 따로 둔다.
struct TierGuide: View {
    @Environment(SessionStore.self) private var session
    @Environment(Preferences.self) private var preferences

    var body: some View {
        VStack(spacing: 30) {
            ScoreHero(me: session.me)
            if !preferences.audience.mayBeUnderFourteen { ActivitySummary() }
            VStack(spacing: 14) {
                SectionHeader(title: "점수 쌓는 방법")
                ActivityList(canCreate: session.me?.role.canCreate ?? false)
            }
            VStack(spacing: 14) {
                SectionHeader(title: "등급과 혜택")
                TierLadder()
            }
            Text("점수는 항목마다 최대치가 있고, 등급은 정기 평가 때 반영돼요. 활동이 줄면 내려갈 수도 있어요.")
                .font(.footnote).foregroundStyle(Theme.muted).padding(.horizontal, Theme.gutter)
        }
    }
}

struct TierGuideView: View {
    var body: some View {
        ScrollView { TierGuide().padding(.vertical, 12).frame(maxWidth: 640).frame(maxWidth: .infinity) }
            .scrollIndicators(.hidden).background { BonusBackdrop(isVip: false) }
            .navigationTitle("활동 점수와 등급").toolbarTitleDisplayMode(.inline)
    }
}

private struct ScoreHero: View {
    let me: Me?
    @Environment(Router.self) private var router
    @ScaledMetric(relativeTo: .largeTitle) private var size = 54

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let me {
                let points = TierPolicy.joiningPoints(since: me.createdAt)
                Text("\(me.displayName)님의 가입 보너스").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.secondary)
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text(points.formatted(.number.locale(.korean))).font(.system(size: size, weight: .heavy, design: .rounded)).monospacedDigit().foregroundStyle(Theme.text)
                    Text("점").font(.title2.weight(.heavy)).foregroundStyle(Theme.brandBright)
                }
                Text("함께한 날마다 2점씩 쌓여요. 시청, 댓글, 좋아요까지 더한 점수로 등급이 정해져요.").font(.subheadline).foregroundStyle(Theme.secondary)
                Button("내 등급과 전체 점수 보기") { router.open(.tierPage) }.buttonStyle(.chip(isSelected: true)).padding(.top, 6).accessibilityIdentifier("my-tier")
            } else {
                Text("보고, 남기고, 좋아하면\n보너스가 쌓여요").font(.largeTitle.weight(.heavy)).foregroundStyle(Theme.text)
                Text("점수가 모이면 실버부터 다이아몬드까지 등급이 오르고 이름 옆에 배지가 붙어요.").font(.subheadline).foregroundStyle(Theme.secondary)
                Button { router.sheet = .signIn } label: { Text("로그인하고 시작하기").frame(maxWidth: .infinity) }.buttonStyle(.primary).padding(.top, 8)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 22).padding(.top, 6)
    }
}
