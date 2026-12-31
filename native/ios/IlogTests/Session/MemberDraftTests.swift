import Foundation
import Testing
@testable import Ilog

/// 가입에서 묻는 것과 아이디를 정하는 규칙.
@MainActor
struct MemberDraftTests {
    private func filled(_ api: APIClient) -> MemberDraft {
        let draft = MemberDraft(api: api)
        draft.displayName = " 김지원 "
        draft.birthDigits = "19950615"
        draft.acceptsTerms = true
        return draft
    }

    @Test(arguments: [("19950615", "1995-06-15"), ("20000229", "2000-02-29")]) func readsBirthDates(digits: String, plain: String) {
        #expect(BirthDate.plain(from: digits) == plain)
    }

    @Test(arguments: ["", "1995061", "19950230", "20010229", "19951301", "29990101", "18000101", "1995-6-1"]) func rejectsImpossibleBirthDates(digits: String) {
        #expect(BirthDate.plain(from: digits) == nil)
    }

    @Test func nothingIsAssumedForTheMember() {
        let draft = filled(StubServer { _ in .json("{}") }.client())
        #expect(draft.isReady)
        draft.birthDigits = ""
        #expect(!draft.isReady)
        draft.birthDigits = "19950615"
        draft.acceptsTerms = false
        #expect(!draft.isReady)
    }

    @Test func usesTheFreeHandleTheServerOffers() async throws {
        let server = StubServer { _ in .json(#"{"handle":"kimjiwon2","available":false}"#) }
        let draft = filled(server.client())
        await draft.lookUpHandle()
        #expect(draft.shownHandle == "kimjiwon2")
        #expect(server.requests.first?.query == "wanted=kimjiwon")
        let sent = try await draft.register { $0 }
        #expect(sent == MemberProfile(handle: "kimjiwon2", displayName: "김지원", birthDate: "1995-06-15", acceptTerms: true, marketingConsent: false))
    }

    @Test func triesAnotherHandleWhenTheSuggestedOneWasJustTaken() async throws {
        let taken = StubServer { $0.path == "/api/auth/handle" ? .fault(500, "E_INTERNAL") : .fault(409, "E_USER_HANDLE_TAKEN") }.client(retry: RetryPolicy(maxAttempts: 1, baseDelay: 0.001))
        let draft = filled(taken)
        var tried: [String] = []
        let handle = try await draft.register { profile in
            tried.append(profile.handle)
            if tried.count == 1 { _ = try await taken.send(.me) }
            return profile.handle
        }
        #expect(tried.first == "kimjiwon")
        #expect(handle.wholeMatch(of: /kimjiwon[0-9]{4}/) != nil)
    }

    @Test func neverReplacesAHandleTheMemberChose() async {
        let taken = StubServer { _ in .fault(409, "E_USER_HANDLE_TAKEN") }.client()
        let draft = filled(taken)
        draft.chosenHandle = "mine"
        var tried: [String] = []
        await #expect(throws: APIError.self) {
            try await draft.register { profile in
                tried.append(profile.handle)
                _ = try await taken.send(.me)
            }
        }
        #expect(tried == ["mine"])
    }

    @Test func emojiNamesStillGetAHandle() async throws {
        let offline = StubServer { _ in .fail(.notConnectedToInternet) }.client(retry: RetryPolicy(maxAttempts: 1, baseDelay: 0.001))
        let draft = filled(offline)
        draft.displayName = "🎬"
        #expect(try await draft.register { $0.handle }.wholeMatch(of: /user[0-9]{4,}/) != nil)
    }
}
