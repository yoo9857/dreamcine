import Foundation
import Testing
@testable import Ilog

struct FormatTests {
    @Test(arguments: [(0, "0:00"), (65, "1:05"), (3700, "1:01:40"), (-5, "0:00")])
    func durations(seconds: Int, text: String) { #expect(Format.duration(seconds) == text) }

    @Test(arguments: [(999, "999"), (9_999, "9,999"), (10_000, "1만"), (12_999, "1.2만"), (1_234_567, "123만"), (99_999_999, "9999만"), (230_000_000, "2.3억")])
    func counts(value: Int, text: String) { #expect(Format.count(value) == text) }

    @Test func birthDateIsTheDayThatWasPicked() throws {
        let midnight = try #require(Calendar.gregorian.date(from: DateComponents(year: 2000, month: 3, day: 1)))
        #expect(midnight.plainDate == "2000-03-01")
    }

    @Test func linksOpenScreens() {
        #expect(Route(url: URL(string: "https://dreamfixo.com/watch/abc")!) == .watch(EpisodeRef(id: "abc")))
        #expect(Route(url: URL(string: "ilog://series/s1")!) == .series(id: "s1", title: nil, creator: nil))
        #expect(Route(url: URL(string: "https://evil.example/watch/abc")!) == nil)
        #expect(Route(url: URL(string: "https://dreamfixo.com/admin/users")!) == nil)
    }
}
