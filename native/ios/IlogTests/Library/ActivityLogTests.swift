import Foundation
import Testing
@testable import Ilog

@MainActor
struct ActivityLogTests {
    private let now = Calendar.gregorian.date(from: DateComponents(year: 2027, month: 1, day: 10, hour: 15))!
    private func daysAgo(_ count: Int) -> Date { Calendar.gregorian.date(byAdding: .day, value: -count, to: now)! }
    private func log(on: Bool = true, folder: URL = .temporaryDirectory.appending(path: UUID().uuidString)) -> ActivityLog { ActivityLog(directory: folder, isEnabled: { on }) }

    @Test func nothingIsRecordedWithoutConsent() {
        let log = log(on: false)
        log.record(.watched(seconds: 60), on: now)
        #expect(log.days.isEmpty)
    }

    @Test func eventsAddUpByDay() {
        let log = log()
        log.record(.watched(seconds: 40), on: now)
        log.record(.watched(seconds: 20), on: now)
        log.record(.completed, on: now)
        #expect(log.week(endingAt: now).map(\.day.watchSeconds) == [0, 0, 0, 0, 0, 0, 60])
        #expect(log.week(endingAt: now).last?.day.completed == 1)
    }

    @Test func streakForgivesTodayButNotYesterday() {
        let log = log()
        for offset in [1, 2, 3, 5] { log.record(.watched(seconds: 5), on: daysAgo(offset)) }
        #expect(log.streak(at: now) == 3)
        log.record(.watched(seconds: 5), on: now)
        #expect(log.streak(at: now) == 4)
    }

    @Test func oldDaysAreForgotten() {
        let log = log()
        log.record(.watched(seconds: 5), on: daysAgo(120))
        log.record(.watched(seconds: 5), on: now)
        #expect(log.days.count == 1)
    }

    @Test func ageLimitsFollowTheRating() {
        #expect(AgeRating.allCases.filter(Audience.child.allows) == [.all])
        #expect(AgeRating.allCases.filter(Audience.twelve.allows) == [.all, .twelve])
        #expect(AgeRating.allCases.filter(Audience.fifteen.allows) == [.all, .twelve, .fifteen])
        #expect(AgeRating.allCases.allSatisfy(Audience.adult.allows))
    }
}
