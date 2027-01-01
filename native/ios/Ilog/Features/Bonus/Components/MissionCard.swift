import SwiftUI

/// 보고, 알림을 켜면 받는 보너스. 어디까지 했는지와 지금 할 일이 한 줄에 있다.
struct MissionCard: View {
    let rewards: Rewards
    let isOpenToAll: Bool
    @Environment(SessionStore.self) private var session
    @Environment(RewardsStore.self) private var store
    @Environment(AlertCenter.self) private var alerts
    @Environment(Router.self) private var router
    @State private var claims = 0

    /// 모르는 보너스는 어떻게 하는지 말해 줄 수 없어 그리지 않는다. 알림은 한 번 받으면 사라진다.
    private var rows: [Mission] { rewards.missions.filter { $0.kind != .unknown && !($0.kind == .notifications && $0.isClaimed) } }

    var body: some View {
        if !rows.isEmpty {
            VStack(alignment: .leading, spacing: 16) {
                Text("오늘의 보너스").font(.headline).foregroundStyle(Theme.text).accessibilityAddTraits(.isHeader)
                ForEach(rows, id: \.kind, content: row)
            }
            .bonusCard()
            .sensoryFeedback(.success, trigger: claims)
        }
    }

    private func row(_ mission: Mission) -> some View {
        HStack(spacing: 12) {
            Image(systemName: symbol(mission.kind)).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.brandBright)
                .frame(width: 42, height: 42).background(Theme.brand.opacity(0.16), in: .circle).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 6) {
                Text("\(title(mission))  \(Text("+\(worth(mission))P").foregroundStyle(Theme.brandBright))").font(.subheadline.weight(.semibold)).monospacedDigit().foregroundStyle(Theme.text)
                if mission.kind == .notifications { Text("새 작품과 댓글 소식을 받아요").font(.caption).foregroundStyle(Theme.muted) } else { progress(mission) }
            }
            Spacer(minLength: 0)
            action(mission)
        }
        .accessibilityElement(children: .combine)
    }

    private func progress(_ mission: Mission) -> some View {
        HStack(spacing: 8) {
            GeometryReader { proxy in
                Capsule().fill(.white.opacity(0.1))
                Capsule().fill(Theme.brand).frame(width: proxy.size.width * CGFloat(mission.progress) / CGFloat(max(1, mission.goal)))
            }
            .frame(height: 4)
            Text("\(mission.progress)/\(mission.goal)분").font(.caption).monospacedDigit().foregroundStyle(Theme.muted).fixedSize()
        }
    }

    @ViewBuilder private func action(_ mission: Mission) -> some View {
        switch mission.kind {
        case .notifications:
            AsyncButton(action: turnOnAlerts) { PillLabel(text: "켜기") }.buttonStyle(.card).accessibilityIdentifier("mission-alerts")
        case _ where mission.isClaimed: PillLabel(text: "받았어요", isOn: false)
        case _ where mission.isDone:
            AsyncButton { await claim(mission.kind) } label: { PillLabel(text: "받기") }.buttonStyle(.card).accessibilityIdentifier("mission-claim")
        default:
            Button { router.tab = mission.kind == .homeDrama ? .home : .recommend } label: { PillLabel(text: "보러 가기", isOn: false) }.buttonStyle(.card)
        }
    }

    private func title(_ mission: Mission) -> String {
        switch mission.kind {
        case .watchToday: "\(mission.goal)분 보기"
        case .homeDrama: "홈에서 드라마·영화 \(mission.goal)분"
        case .notifications: "알림 켜기"
        case .unknown: ""
        }
    }

    private func symbol(_ kind: Mission.Kind) -> String {
        switch kind {
        case .watchToday: "timer"
        case .homeDrama: "tv.fill"
        case .notifications: "bell.fill"
        case .unknown: "gift.fill"
        }
    }

    /// 알림은 한 번뿐이라 신규 보너스를 곱하지 않는다.
    private func worth(_ mission: Mission) -> Int { mission.kind == .notifications ? mission.points : rewards.worth(mission.points) }

    private var isAllowed: Bool {
        if session.me != nil || isOpenToAll { return true }
        router.sheet = .signIn
        return false
    }

    private func claim(_ kind: Mission.Kind) async {
        guard isAllowed else { return }
        do {
            let points = try await store.claim(kind)
            if points > 0 {
                claims += 1
                router.say("\(points)P를 받았어요.")
            }
        } catch { router.say(error) }
    }

    /// 광고성 소식은 따로 동의를 받아야 하므로 켜지 않는다. 이미 거절했으면 iPhone 설정으로 가는 길을 보여 준다.
    private func turnOnAlerts() async {
        guard isAllowed else { return }
        await alerts.refreshPermission()
        if alerts.permission == .notAsked { _ = await alerts.askPermission() }
        guard alerts.permission == .allowed else { router.open(.alertSettings); return }
        for topic in AlertTopic.personal { alerts.set(topic, true) }
        await claim(.notifications)
    }
}
