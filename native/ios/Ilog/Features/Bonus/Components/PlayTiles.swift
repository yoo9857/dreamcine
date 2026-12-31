import SwiftUI

/// 룰렛으로 들어가는 문. 바퀴가 살짝 보여 무엇인지 바로 안다.
struct RouletteTile: View {
    let roulette: Roulette
    let onOpen: () -> Void

    var body: some View {
        Button(action: onOpen) {
            VStack(alignment: .leading, spacing: 4) {
                Text("행운 룰렛").font(.headline).foregroundStyle(Theme.text)
                Text("최대 \(roulette.slots.map(\.points).max() ?? 0)P").font(.footnote).foregroundStyle(Theme.muted)
                Spacer(minLength: 54)
                PillLabel(text: roulette.spunToday ? "내일 다시" : "무료로 돌리기", isOn: !roulette.spunToday)
            }
            .frame(maxHeight: .infinity, alignment: .topLeading)
            .bonusCard(padding: 16)
            .overlay(alignment: .trailing) {
                RouletteWheel(slots: roulette.slots, angle: 18, isLit: false).frame(width: 126).offset(x: 48, y: -8).opacity(roulette.spunToday ? 0.35 : 1).allowsHitTesting(false)
            }
            .clipShape(.rect(cornerRadius: 24))
        }
        .buttonStyle(.card).accessibilityElement(children: .combine).accessibilityIdentifier("open-roulette")
    }
}

/// 광고 두 번이 회차 한 편이 된다는 것을 칸으로 보여 준다.
struct AdTile: View {
    let rewards: Rewards

    private var perEpisode: Int { max(1, rewards.episodeCost / max(1, rewards.ads.points)) }
    private var filled: Int { rewards.ads.watchedToday % perEpisode }

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("광고 \(perEpisode)번 = 1편").font(.headline).foregroundStyle(Theme.text)
            Text("오늘 \(rewards.ads.watchedToday)/\(rewards.ads.dailyMax)번").font(.footnote).monospacedDigit().foregroundStyle(Theme.muted).accessibilityIdentifier("ad-count")
            Spacer(minLength: 10)
            HStack(spacing: 6) {
                ForEach(0..<perEpisode, id: \.self) { index in
                    RoundedRectangle(cornerRadius: 9).fill(index < filled ? AnyShapeStyle(Theme.brand) : AnyShapeStyle(.white.opacity(0.08)))
                        .overlay { Image(systemName: index < filled ? "checkmark" : "play.fill").font(.caption.weight(.heavy)).foregroundStyle(index < filled ? .white : Theme.muted) }
                }
                Image(systemName: "arrow.right").font(.caption2.weight(.bold)).foregroundStyle(Theme.muted)
                Image(systemName: "film.fill").font(.title3).foregroundStyle(Theme.brandBright)
            }
            .frame(height: 32).animation(.snappy, value: filled).accessibilityHidden(true)
            Spacer(minLength: 10)
            AdRewardButton { PillLabel(text: rewards.ads.hasLeft ? "\(rewards.ads.points)P 받기" : "오늘은 끝", isOn: rewards.ads.hasLeft) }.buttonStyle(.card)
        }
        .frame(maxHeight: .infinity, alignment: .topLeading)
        .bonusCard(padding: 16)
    }
}
