import CoreGraphics
import Testing
@testable import Ilog

@MainActor
struct FocusTrackerTests {
    /// 높이 300 카드 다섯 장, 화면 높이 700.
    private func tracker() -> FocusTracker {
        let tracker = FocusTracker()
        for index in 0..<5 { tracker.place("\(index)", at: CGRect(x: 0, y: CGFloat(index) * 300, width: 300, height: 280)) }
        return tracker
    }

    @Test func everyCardGetsItsTurn() {
        let tracker = tracker()
        let seen = stride(from: 0, through: 800, by: 10).compactMap { tracker.focused(offset: CGFloat($0), viewport: 700, content: 1500) }
        var order: [String] = []
        for id in seen where order.last != id { order.append(id) }
        #expect(order == ["0", "1", "2", "3", "4"])
    }

    @Test func pullingPastTheTopKeepsTheFirstCard() {
        #expect(tracker().focused(offset: -120, viewport: 700, content: 1500) == "0")
    }

    @Test func emptyPageHasNoFocus() {
        #expect(FocusTracker().focused(offset: 0, viewport: 700, content: 0) == nil)
    }
}
