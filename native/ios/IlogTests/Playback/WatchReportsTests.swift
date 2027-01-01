import Foundation
import Testing
@testable import Ilog

struct WatchReportsTests {
    private struct Report: Equatable, Sendable { let id: String; let seconds: Int; let isFromHome: Bool }

    private actor Inbox {
        var failure: APIError?
        private(set) var got: [Report] = []
        func fail(with error: APIError?) { failure = error }
        func take(_ report: Report) throws { if let failure { throw failure }; got.append(report) }
    }

    private func make() -> (WatchReports, Inbox) {
        let inbox = Inbox()
        return (WatchReports { try await inbox.take(Report(id: $0, seconds: $1, isFromHome: $2)) }, inbox)
    }

    @Test func sendsOnceThirtySecondsGather() async {
        let (reports, inbox) = make()
        await reports.add("a", seconds: 15.4, isFromHome: true, by: "me")
        #expect(await inbox.got.isEmpty)
        await reports.add("a", seconds: 15.4, isFromHome: true, by: "me")
        #expect(await inbox.got == [Report(id: "a", seconds: 30, isFromHome: true)])
    }

    @Test func whatWasWatchedOfflineIsSentInParts() async {
        let (reports, inbox) = make()
        await inbox.fail(with: .offline)
        for _ in 0..<7 { await reports.add("a", seconds: 30, isFromHome: false, by: "me") }
        await inbox.fail(with: nil)
        await reports.flush()
        #expect(await inbox.got.map(\.seconds) == [90, 90, 30])
    }

    @Test func aRefusedWorkDoesNotBlockTheNext() async {
        let (reports, inbox) = make()
        await inbox.fail(with: .server(ServerFault(status: 404, rawCode: "E_EPISODE_NOT_FOUND", message: "")))
        await reports.add("gone", seconds: 40, isFromHome: false, by: "me")
        await inbox.fail(with: nil)
        await reports.add("b", seconds: 31, isFromHome: false, by: "me")
        #expect(await inbox.got == [Report(id: "b", seconds: 31, isFromHome: false)])
    }

    @Test func theNextPersonDoesNotInheritTheTime() async {
        let (reports, inbox) = make()
        await reports.add("a", seconds: 29, isFromHome: false, by: "first")
        await reports.add("a", seconds: 29, isFromHome: false, by: "second")
        #expect(await inbox.got.isEmpty)
    }
}
