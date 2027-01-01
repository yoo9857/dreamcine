import SwiftUI

/// 지금 가진 포인트와, 다음 한 편까지 얼마나 남았는지. 화면을 열면 가장 먼저 읽힌다.
struct PointHero: View {
    let rewards: Rewards
    let isMember: Bool
    @Environment(Router.self) private var router
    @ScaledMetric(relativeTo: .largeTitle) private var size = 54

    private var episodes: Int { rewards.balance / max(1, rewards.episodeCost) }
    private var remainder: Int { rewards.balance % max(1, rewards.episodeCost) }

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            HStack(alignment: .center, spacing: 16) {
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 8) {
                        Text(isMember ? "내 포인트" : "처음 오셨나요?").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.secondary)
                        if let boost = rewards.boost, boost.daysLeft() > 0 {
                            Text("신규 \(boost.multiplier)배 · \(boost.daysLeft())일 남음").font(.caption.weight(.bold)).foregroundStyle(Theme.vip)
                                .padding(.horizontal, 9).padding(.vertical, 4).background(Theme.vip.opacity(0.16), in: .capsule).accessibilityIdentifier("boost")
                        }
                    }
                    if isMember { balance } else { Text("\(rewards.freeEpisodesLeft)편을\n무료로 보세요").font(.largeTitle.weight(.heavy)).foregroundStyle(Theme.text) }
                    Text(guide).font(.subheadline).foregroundStyle(Theme.secondary).padding(.top, 2)
                }
                Spacer(minLength: 0)
                if isMember { EpisodeRing(progress: rewards.vip.isActive || episodes > 0 ? 1 : Double(remainder) / Double(max(1, rewards.episodeCost)), count: rewards.vip.isActive ? nil : episodes) }
            }
            if isMember {
                HStack(spacing: 8) {
                    fact("gift.fill", rewards.vip.isActive ? "무료 시청 무제한" : rewards.freeEpisodesLeft > 0 ? "무료 \(rewards.freeEpisodesLeft)편 남음" : "무료 시청을 다 썼어요")
                    Button { router.open(.pointHistory) } label: { fact("list.bullet.rectangle.fill", "포인트 내역", chevron: true) }.buttonStyle(.card).accessibilityIdentifier("point-history")
                }
            } else {
                Button { router.sheet = .signIn } label: { Text("로그인하고 시작하기").frame(maxWidth: .infinity) }.buttonStyle(.primary).accessibilityIdentifier("bonus-signin")
            }
        }
        .padding(.horizontal, 6).padding(.top, 6).padding(.bottom, 4)
    }

    private var balance: some View {
        HStack(alignment: .firstTextBaseline, spacing: 4) {
            Text(rewards.balance.formatted(.number.locale(.korean))).font(.system(size: size, weight: .heavy, design: .rounded)).monospacedDigit()
                .contentTransition(.numericText(value: Double(rewards.balance))).animation(.snappy(duration: 0.7), value: rewards.balance)
            Text("P").font(.title.weight(.heavy)).foregroundStyle(Theme.brandBright)
        }
        .foregroundStyle(Theme.text).lineLimit(1).minimumScaleFactor(0.5)
        .accessibilityElement(children: .ignore).accessibilityLabel("\(rewards.balance)포인트").accessibilityIdentifier("wallet-balance")
    }

    private var guide: String {
        if !isMember { return "그 뒤에는 출석과 룰렛으로 모은 포인트로 봐요." }
        if rewards.vip.isActive { return "VIP는 포인트 없이 모두 볼 수 있어요" }
        return episodes > 0 ? "지금 \(episodes)편을 열 수 있어요" : "\(rewards.episodeCost - remainder)P 더 모으면 1편"
    }

    private func fact(_ symbol: String, _ text: String, chevron: Bool = false) -> some View {
        HStack(spacing: 6) {
            Image(systemName: symbol).font(.caption).foregroundStyle(rewards.vip.isActive ? Theme.vip : Theme.brandBright)
            Text(text).font(.footnote.weight(.semibold)).foregroundStyle(Theme.text).lineLimit(1)
            if chevron { Image(systemName: "chevron.right").font(.caption2.weight(.bold)).foregroundStyle(Theme.muted) }
        }
        .padding(.horizontal, 12).frame(minHeight: 36).background(.white.opacity(0.08), in: .capsule)
    }
}

/// 한 편이 채워지는 고리. 다 차면 볼 수 있는 편수를 보여 준다.
private struct EpisodeRing: View {
    let progress: Double
    /// VIP 는 셀 필요가 없다.
    let count: Int?

    private var tint: AnyShapeStyle { count == nil ? AnyShapeStyle(Theme.vipGradient) : AnyShapeStyle(LinearGradient(colors: [Theme.brandBright, Theme.brand], startPoint: .top, endPoint: .bottom)) }

    var body: some View {
        ZStack {
            Circle().stroke(.white.opacity(0.1), lineWidth: 9)
            Circle().trim(from: 0, to: max(0.001, progress)).stroke(tint, style: StrokeStyle(lineWidth: 9, lineCap: .round)).rotationEffect(.degrees(-90))
            VStack(spacing: 1) {
                Image(systemName: count == nil ? "crown.fill" : "film.fill").font(.title3).foregroundStyle(tint)
                Text(count.map { $0 > 0 ? "\($0)편" : "\(Int(progress * 100))%" } ?? "VIP").font(.caption.weight(.heavy)).monospacedDigit().foregroundStyle(Theme.text)
            }
        }
        .frame(width: 92, height: 92).animation(.snappy(duration: 0.8), value: progress).accessibilityHidden(true)
    }
}
