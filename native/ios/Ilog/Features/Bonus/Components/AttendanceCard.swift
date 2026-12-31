import SwiftUI

/// 7일이 한 줄로 이어지는 출석판. 오늘 칸이 도드라지고, 이을수록 길이 채워진다.
struct AttendanceCard: View {
    let attendance: Attendance
    let isOpenToAll: Bool
    @Environment(SessionStore.self) private var session
    @Environment(RewardsStore.self) private var store
    @Environment(Router.self) private var router
    @State private var claims = 0
    @State private var earned = 0

    private var last: Int { attendance.points.count - 1 }
    private var next: Int { attendance.points.indices.contains(attendance.streakDay) ? attendance.points[attendance.streakDay] : attendance.points.first ?? 0 }

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            HStack(spacing: 8) {
                Text("출석체크").font(.headline).foregroundStyle(Theme.text).accessibilityAddTraits(.isHeader)
                if attendance.streakDay > 0 { Label("\(attendance.streakDay)일 연속", systemImage: "flame.fill").font(.caption.weight(.bold)).foregroundStyle(Theme.brandBright).padding(.horizontal, 9).padding(.vertical, 4).background(Theme.brand.opacity(0.18), in: .capsule) }
                Spacer()
                Text("모두 이으면 \(attendance.points.reduce(0, +))P").font(.footnote).foregroundStyle(Theme.muted)
            }
            HStack(alignment: .top, spacing: 0) { ForEach(Array(attendance.points.enumerated()), id: \.offset) { index, points in day(index, points).frame(maxWidth: .infinity) } }
                .background(alignment: .top) { track.padding(.top, 20) }
            action
        }
        .bonusCard()
        .sensoryFeedback(.success, trigger: claims)
    }

    private var track: some View {
        GeometryReader { proxy in
            let cell = proxy.size.width / CGFloat(attendance.points.count)
            let full = proxy.size.width - cell
            ZStack(alignment: .leading) {
                Capsule().fill(.white.opacity(0.1))
                Capsule().fill(Theme.brand).frame(width: full * CGFloat(max(0, attendance.streakDay - 1)) / CGFloat(max(1, last)))
            }
            .frame(width: full, height: 4).offset(x: cell / 2).animation(.snappy(duration: 0.6), value: attendance.streakDay)
        }
        .frame(height: 4)
    }

    private func day(_ index: Int, _ points: Int) -> some View {
        let isDone = index < attendance.streakDay
        let isToday = index == attendance.streakDay && !attendance.claimedToday
        return VStack(spacing: 7) {
            ZStack {
                Circle().fill(isDone ? AnyShapeStyle(Theme.brand) : index == last ? AnyShapeStyle(Theme.vipGradient) : AnyShapeStyle(Theme.overlay))
                if isToday { Circle().strokeBorder(Theme.brandBright, lineWidth: 2.5) }
                if isDone { Image(systemName: "checkmark").font(.footnote.weight(.heavy)).foregroundStyle(.white) } else if index == last { Image(systemName: "gift.fill").font(.footnote).foregroundStyle(.black) } else {
                    Text("\(points)").font(.footnote.weight(.heavy)).monospacedDigit().foregroundStyle(isToday ? Theme.text : Theme.muted)
                }
            }
            .frame(width: 40, height: 40).background(Theme.elevated, in: .circle).scaleEffect(isToday ? 1.1 : 1).animation(.bouncy, value: isDone)
            Text(isToday ? "오늘" : "\(index + 1)일").font(.caption2.weight(isToday ? .heavy : .medium)).foregroundStyle(isToday ? Theme.text : Theme.muted)
        }
        .accessibilityElement(children: .ignore).accessibilityLabel("\(index + 1)일째 \(points)포인트").accessibilityValue(isDone ? "받음" : isToday ? "오늘 받을 수 있음" : "")
    }

    @ViewBuilder private var action: some View {
        if attendance.claimedToday {
            Label("오늘 출석 완료 · 내일 오면 \(next)P", systemImage: "checkmark.circle.fill").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.secondary)
                .frame(maxWidth: .infinity, minHeight: 44).background(.white.opacity(0.05), in: .capsule).accessibilityIdentifier("attendance-done")
                .overlay(alignment: .top) { EarnedBurst(points: earned, trigger: claims) }
        } else {
            AsyncButton(action: claim) { Text("오늘 출석하고 \(next)P 받기").frame(maxWidth: .infinity) }.buttonStyle(.primary).accessibilityIdentifier("claim-attendance")
        }
    }

    private func claim() async {
        guard session.me != nil || isOpenToAll else { router.sheet = .signIn; return }
        do {
            earned = try await store.claimAttendance()
            if earned > 0 { claims += 1 }
        } catch { router.say(error) }
    }
}

/// 받은 포인트가 위로 떠오른다.
private struct EarnedBurst: View {
    let points: Int
    let trigger: Int
    private struct Motion { var y = 0.0, opacity = 0.0, scale = 0.6 }

    var body: some View {
        Text("+\(points)P").font(.title2.weight(.heavy)).foregroundStyle(Theme.vipGradient)
            .keyframeAnimator(initialValue: Motion(), trigger: trigger) { view, motion in view.scaleEffect(motion.scale).offset(y: motion.y).opacity(motion.opacity) } keyframes: { _ in
                KeyframeTrack(\.y) { SpringKeyframe(-34, duration: 0.45); LinearKeyframe(-40, duration: 0.7); CubicKeyframe(-64, duration: 0.35) }
                KeyframeTrack(\.opacity) { LinearKeyframe(1, duration: 0.15); LinearKeyframe(1, duration: 1); LinearKeyframe(0, duration: 0.35) }
                KeyframeTrack(\.scale) { SpringKeyframe(1.15, duration: 0.35); SpringKeyframe(1, duration: 0.4) }
            }
            .allowsHitTesting(false).accessibilityHidden(true)
    }
}
