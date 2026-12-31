import Foundation
import Testing
@testable import Ilog

struct AlertPlannerTests {
    private let calendar: Calendar = { var calendar = Calendar(identifier: .gregorian); calendar.timeZone = TimeZone(identifier: "Asia/Seoul")!; return calendar }()
    private func time(_ hour: Int, day: Int = 10) -> Date { calendar.date(from: DateComponents(year: 2027, month: 1, day: day, hour: hour))! }
    private let all = AlertSettings(topics: Set(AlertTopic.allCases))

    private func work(_ id: String, rating: AgeRating = .all) -> FeedItem {
        FeedItem(episodeId: id, title: "작품 \(id)", thumbUrl: nil, durationSec: 30, ageRating: rating, viewCount: BigCount(0), likeCount: 0, publishedAt: .now,
                 series: SeriesRef(id: "s", title: "s", slug: "s", workType: .film), aspectRatio: nil, creator: PublicUser(handle: "kim", displayName: "김감독", avatarUrl: nil), isLiked: false)
    }

    private func notice(_ id: String, _ type: String, at date: Date) throws -> AppNotification {
        let json = #"{"id":"\#(id)","userId":"u","type":"\#(type)","payload":{"episodeId":"e1"},"readAt":null,"createdAt":"\#(date.formatted(Date.ISO8601FormatStyle(includingFractionalSeconds: true)))"}"#
        return try JSONDecoder.ilog.decode(AppNotification.self, from: Data(json.utf8))
    }

    @Test func newTopWorkIsAnnouncedOnce() {
        var memory = AlertMemory()
        let first = AlertPlanner.plan(.init(popular: [work("a")]), settings: all, memory: &memory, audience: .adult, now: time(12), calendar: calendar)
        #expect(first.isEmpty)
        let changed = AlertPlanner.plan(.init(popular: [work("b")]), settings: all, memory: &memory, audience: .adult, now: time(15), calendar: calendar)
        #expect(changed.map(\.link) == ["ilog://watch/b"])
        #expect(changed.first?.title.hasPrefix("(광고)") == true)
        #expect(changed.first?.body.contains("수신 거부") == true)
        #expect(AlertPlanner.plan(.init(popular: [work("b")]), settings: all, memory: &memory, audience: .adult, now: time(16), calendar: calendar).isEmpty)
        // 하루에 한 번을 넘지 않는다.
        #expect(AlertPlanner.plan(.init(popular: [work("c")]), settings: all, memory: &memory, audience: .adult, now: time(17), calendar: calendar).isEmpty)
    }

    @Test func promotionsWaitUntilMorning() {
        #expect(AlertPlanner.outsideQuietHours(time(20), calendar: calendar) == nil)
        #expect(AlertPlanner.outsideQuietHours(time(22), calendar: calendar) == calendar.date(from: DateComponents(year: 2027, month: 1, day: 11, hour: 8, minute: 30)))
        #expect(AlertPlanner.outsideQuietHours(time(3), calendar: calendar) == calendar.date(from: DateComponents(year: 2027, month: 1, day: 10, hour: 8, minute: 30)))
    }

    @Test func nothingIsSentWithoutConsent() throws {
        var memory = AlertMemory(lastTopID: "a")
        let news = AlertPlanner.News(notifications: [try notice("n", "NEW_EPISODE", at: time(9))], unreadMessages: 3, popular: [work("b")])
        #expect(AlertPlanner.plan(news, settings: AlertSettings(), memory: &memory, audience: .adult, now: time(12), calendar: calendar).isEmpty)
    }

    @Test func worksAboveTheChosenAgeAreNeverPromoted() {
        var memory = AlertMemory(lastTopID: "a")
        let alerts = AlertPlanner.plan(.init(popular: [work("x", rating: .nineteen), work("b")]), settings: all, memory: &memory, audience: .twelve, now: time(12), calendar: calendar)
        #expect(alerts.map(\.link) == ["ilog://watch/b"])
    }

    @Test func sameNewsIsNotRepeated() throws {
        var memory = AlertMemory()
        let news = AlertPlanner.News(notifications: [try notice("1", "NEW_COMMENT", at: time(9)), try notice("2", "NEW_COMMENT", at: time(10)), try notice("3", "NEW_EPISODE", at: time(10))], unreadMessages: 1)
        let alerts = AlertPlanner.plan(news, settings: all, memory: &memory, audience: .adult, now: time(12), calendar: calendar)
        #expect(alerts.map(\.topic) == [.newWork, .social])
        #expect(alerts.last?.body == "메시지 1개, 댓글 2개가 도착했어요.")
        #expect(AlertPlanner.plan(news, settings: all, memory: &memory, audience: .adult, now: time(13), calendar: calendar).isEmpty)
    }

    @Test func bonusComesEveryHundredDaysAtNoon() throws {
        let joined = time(10, day: 1)
        let alert = try #require(AlertPlanner.nextBonus(joinedAt: joined, now: joined.addingTimeInterval(130 * 86_400), calendar: calendar))
        #expect(alert.title.contains("200일"))
        #expect(alert.body.contains("400점"))
        #expect(alert.date.map { calendar.component(.hour, from: $0) } == 12)
        #expect(AlertPlanner.nextBonus(joinedAt: joined, now: joined.addingTimeInterval(4000 * 86_400), calendar: calendar) == nil)
    }

    @Test func alertsLeadSomewhere() {
        #expect(Route(url: URL(string: "ilog://inbox")!) == .inbox)
        #expect(Route(url: URL(string: "ilog://watch/b")!) == .watch(EpisodeRef(id: "b")))
    }

    private func board(_ streak: Int, claimed: Bool) -> Attendance { Attendance(points: [10, 10, 20, 20, 30, 30, 100], streakDay: streak, claimedToday: claimed) }

    @Test func remindsAttendanceOncePerDayAtADecentHour() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Asia/Seoul")!
        func at(_ hour: Int, day: Int = 31) -> Date { calendar.date(from: DateComponents(year: 2026, month: 12, day: day, hour: hour))! }

        let tonight = try #require(AlertPlanner.attendance(board(2, claimed: false), now: at(10), calendar: calendar))
        #expect(tonight.date == at(19))
        #expect(tonight.title == "(광고) 출석하고 20P 받기")
        #expect(tonight.body.contains("2일째") && tonight.body.contains("수신 거부"))

        let tomorrow = try #require(AlertPlanner.attendance(board(3, claimed: true), now: at(10), calendar: calendar))
        #expect(tomorrow.date == calendar.date(from: DateComponents(year: 2027, month: 1, day: 1, hour: 12)))
        #expect(tomorrow.title.contains("20P"))

        // 오늘을 놓쳤거나 7일을 다 채웠으면 첫날 값이다.
        #expect(AlertPlanner.attendance(board(5, claimed: false), now: at(22), calendar: calendar)?.title.contains("10P") == true)
        #expect(AlertPlanner.attendance(board(7, claimed: true), now: at(10), calendar: calendar)?.title.contains("10P") == true)
        #expect(AlertPlanner.attendance(nil, now: at(10), calendar: calendar) == nil)
    }
}
