import SwiftUI

/// 하루 한 번 무료로 돌리는 룰렛. 결과는 서버가 정하고 확률은 늘 보인다.
struct RouletteSheet: View {
    let roulette: Roulette
    let isOpenToAll: Bool
    @Environment(\.dismiss) private var dismiss
    @Environment(SessionStore.self) private var session
    @Environment(RewardsStore.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var angle = 0.0
    @State private var isSpinning = false
    @State private var won: Int?
    @State private var wins = 0
    @State private var ticks = 0
    @State private var height: CGFloat = 720

    var body: some View {
        ScrollView {
            VStack(spacing: 22) {
                VStack(spacing: 6) {
                    Text(won.map { "\($0)P 당첨!" } ?? "행운 룰렛").font(.largeTitle.weight(.heavy)).foregroundStyle(won == nil ? AnyShapeStyle(Theme.text) : AnyShapeStyle(Theme.vipGradient)).contentTransition(.opacity)
                    Text(subtitle).font(.subheadline).foregroundStyle(Theme.secondary)
                }
                .animation(.snappy, value: won).accessibilityElement(children: .combine).accessibilityIdentifier("roulette-result")
                RouletteWheel(slots: roulette.slots, angle: angle, isSpinning: isSpinning).frame(maxWidth: 330).shadow(color: Theme.brand.opacity(0.45), radius: 30)
                action
                odds
            }
            .padding(.horizontal, 24).padding(.top, 34).padding(.bottom, 12).frame(maxWidth: 520).frame(maxWidth: .infinity)
            .onGeometryChange(for: CGFloat.self, of: \.size.height) { height = $0 }
        }
        .scrollIndicators(.hidden).scrollBounceBehavior(.basedOnSize)
        .background { RadialGradient(colors: [Theme.brand.opacity(0.35), Theme.background], center: .init(x: 0.5, y: 0.3), startRadius: 10, endRadius: 420).background(Theme.background).ignoresSafeArea() }
        .overlay { Confetti(trigger: wins).ignoresSafeArea() }
        // 내용만큼만 올라와 아래가 비지 않는다.
        .presentationDetents([.height(height)]).presentationDragIndicator(.visible).interactiveDismissDisabled(isSpinning)
        .sensoryFeedback(.success, trigger: wins)
        .sensoryFeedback(.impact(weight: .light, intensity: 0.6), trigger: ticks)
    }

    private var subtitle: String {
        if won != nil { return "포인트를 바로 쓸 수 있어요" }
        return roulette.spunToday ? "오늘은 돌렸어요. 내일 다시 만나요" : "하루에 한 번, 무료로 돌려요"
    }

    @ViewBuilder private var action: some View {
        if won != nil || roulette.spunToday {
            Button { dismiss() } label: { Text("확인").frame(maxWidth: .infinity) }.buttonStyle(.primary).accessibilityIdentifier("close-roulette")
        } else {
            Button { Task { await spin() } } label: { Text(isSpinning ? "돌아가는 중…" : "돌리기").frame(maxWidth: .infinity) }.buttonStyle(.primary).disabled(isSpinning).accessibilityIdentifier("spin-roulette")
        }
    }

    private var odds: some View {
        VStack(spacing: 10) {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 3), spacing: 8) {
                ForEach(roulette.slots.sorted { $0.points < $1.points }, id: \.points) { slot in
                    HStack(spacing: 6) {
                        Text("\(slot.points)P").font(.footnote.weight(.bold)).foregroundStyle(won == slot.points ? .black : Theme.text)
                        Text("\(slot.percent)%").font(.footnote).foregroundStyle(won == slot.points ? .black.opacity(0.7) : Theme.muted)
                    }
                    .monospacedDigit().frame(maxWidth: .infinity, minHeight: 34)
                    .background(won == slot.points ? AnyShapeStyle(Theme.vipGradient) : AnyShapeStyle(.white.opacity(0.07)), in: .rect(cornerRadius: 10)).accessibilityElement(children: .combine)
                }
            }
            Text("당첨 확률이에요. 칸의 크기와는 달라요.").font(.caption).foregroundStyle(Theme.muted)
        }
    }

    private func spin() async {
        guard session.me != nil || isOpenToAll else { dismiss(); router.sheet = .signIn; return }
        isSpinning = true
        defer { isSpinning = false }
        do {
            let claim = try await store.spinRoulette()
            guard let index = claim.slotIndex else { store.apply(claim.rewards); return }
            await turn(to: index)
            won = claim.points
            wins += 1
            store.apply(claim.rewards)
        } catch {
            dismiss()
            router.say(error)
        }
    }

    private func turn(to index: Int) async {
        let length = reduceMotion ? 0.3 : 4.6
        let end = RouletteWheel.landing(on: index, of: roulette.slots.count, from: angle, turns: reduceMotion ? 0 : 7)
        let clicks = Task { if !reduceMotion { await tick(for: length) } }
        await withCheckedContinuation { done in
            withAnimation(reduceMotion ? .easeOut(duration: length) : .timingCurve(0.1, 0.7, 0.1, 1, duration: length)) { angle = end } completion: { done.resume() }
        }
        clicks.cancel()
    }

    /// 바퀴가 느려질수록 손끝의 떨림도 드물어진다.
    private func tick(for length: Double) async {
        var gap = 0.06, passed = 0.0
        while passed < length - 0.3, !Task.isCancelled {
            ticks += 1
            try? await Task.sleep(for: .seconds(gap))
            passed += gap
            gap *= 1.09
        }
    }
}
