import SwiftUI

/// 여섯 칸 바퀴. 위쪽 바늘이 가리키는 칸이 결과다. 그림은 한 번만 그리고 도는 동안에는 그 그림을 돌리기만 한다.
struct RouletteWheel: View {
    let slots: [Roulette.Slot]
    let angle: Double
    /// 테두리의 전구. 도는 동안 번갈아 켜진다.
    var isLit = true
    var isSpinning = false

    var body: some View {
        GeometryReader { proxy in
            let radius = min(proxy.size.width, proxy.size.height) / 2
            let rim = radius * 0.09
            ZStack {
                Circle().fill(LinearGradient(colors: [Color(hex: 0x3A0D12), Color(hex: 0x17070A)], startPoint: .top, endPoint: .bottom))
                Circle().strokeBorder(Theme.vipGradient.opacity(0.8), lineWidth: 1.5)
                WheelFace(slots: slots).padding(rim).drawingGroup().rotationEffect(.degrees(angle))
                if isLit { Bulbs(isSpinning: isSpinning).padding(rim * 0.24) }
                Circle().fill(Theme.background).frame(width: radius * 0.44).overlay { Circle().strokeBorder(Theme.vipGradient, lineWidth: 2) }
                    .overlay { Image(systemName: "gift.fill").font(.system(size: radius * 0.17)).foregroundStyle(Theme.vipGradient) }.shadow(color: .black.opacity(0.5), radius: 6)
            }
            .overlay(alignment: .top) {
                Image(systemName: "arrowtriangle.down.fill").font(.system(size: radius * 0.2)).foregroundStyle(.white).shadow(color: .black.opacity(0.6), radius: 4, y: 2).offset(y: -radius * 0.06)
            }
        }
        .aspectRatio(1, contentMode: .fit).accessibilityHidden(true)
    }

    /// 고른 칸의 가운데가 바늘 아래에 오는 각도. 지금보다 늘 앞으로만 돈다.
    static func landing(on index: Int, of count: Int, from angle: Double, turns: Int) -> Double {
        let step = 360 / Double(max(1, count))
        let target = 360 - (Double(index) + 0.5) * step
        let current = angle.truncatingRemainder(dividingBy: 360)
        return angle + (target - current + 360).truncatingRemainder(dividingBy: 360) + Double(turns * 360)
    }
}

private struct WheelFace: View {
    let slots: [Roulette.Slot]
    private var step: Double { 360 / Double(max(1, slots.count)) }
    private var top: Int { slots.map(\.points).max() ?? 0 }

    var body: some View {
        GeometryReader { proxy in
            let radius = min(proxy.size.width, proxy.size.height) / 2
            ZStack {
                ForEach(Array(slots.enumerated()), id: \.offset) { index, slot in
                    let wedge = Wedge(start: .degrees(Double(index) * step), end: .degrees(Double(index + 1) * step))
                    wedge.fill(color(index, slot)).overlay { wedge.stroke(.black.opacity(0.25), lineWidth: 1) }
                    VStack(spacing: 0) {
                        Text("\(slot.points)").font(.system(size: radius * 0.2, weight: .heavy, design: .rounded))
                        Text("P").font(.system(size: radius * 0.1, weight: .heavy))
                    }
                    .foregroundStyle(slot.points == top ? .black : .white).offset(y: -radius * 0.67).rotationEffect(.degrees((Double(index) + 0.5) * step))
                }
                Circle().fill(RadialGradient(colors: [.clear, .black.opacity(0.28)], center: .center, startRadius: radius * 0.55, endRadius: radius))
            }
        }
    }

    private func color(_ index: Int, _ slot: Roulette.Slot) -> AnyShapeStyle {
        slot.points == top ? AnyShapeStyle(Theme.vipGradient) : AnyShapeStyle(index.isMultiple(of: 2) ? Color(hex: 0xE0121B) : Color(hex: 0x8A0F18))
    }
}

/// 도는 동안에만 시계를 쓴다. 멈춰 있을 때는 다시 그리지 않는다.
private struct Bulbs: View {
    let isSpinning: Bool
    private static let count = 24

    var body: some View {
        TimelineView(.animation(minimumInterval: 0.16, paused: !isSpinning)) { timeline in
            let phase = isSpinning ? Int(timeline.date.timeIntervalSinceReferenceDate / 0.16) : 0
            Canvas { context, size in
                let radius = min(size.width, size.height) / 2
                let bulb = radius * 0.028
                for index in 0..<Self.count {
                    let angle = Double(index) / Double(Self.count) * 2 * .pi
                    let center = CGPoint(x: size.width / 2 + cos(angle) * (radius - bulb), y: size.height / 2 + sin(angle) * (radius - bulb))
                    context.fill(Path(ellipseIn: CGRect(x: center.x - bulb, y: center.y - bulb, width: bulb * 2, height: bulb * 2)), with: .color((index + phase).isMultiple(of: 2) ? Theme.vip : .white.opacity(0.35)))
                }
            }
        }
    }
}

private struct Wedge: Shape {
    let start: Angle
    let end: Angle
    func path(in rect: CGRect) -> Path {
        var path = Path()
        let center = CGPoint(x: rect.midX, y: rect.midY)
        path.move(to: center)
        path.addArc(center: center, radius: min(rect.width, rect.height) / 2, startAngle: start - .degrees(90), endAngle: end - .degrees(90), clockwise: false)
        path.closeSubpath()
        return path
    }
}
