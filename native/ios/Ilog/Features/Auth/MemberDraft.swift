import Foundation
import Observation

/// 이메일 가입과 Apple 가입이 함께 쓰는 입력과 규칙.
@MainActor @Observable
final class MemberDraft {
    var displayName = ""
    /// 사람이 직접 고른 아이디. `nil` 이면 이름에서 만든 것을 쓴다.
    var chosenHandle: String?
    var birthDigits = ""
    var acceptsTerms = false
    var acceptsMarketing = false
    private var lookup: (wanted: String, free: FreeHandle)?

    private let api: APIClient
    init(api: APIClient) { self.api = api }

    var name: String { displayName.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var suggested: String { HandleSuggestion.make(from: name) }
    /// 서버에 물어볼 아이디. 이름을 적기 전에는 묻지 않는다.
    var wantedHandle: String? { chosenHandle ?? (name.isEmpty ? nil : suggested) }
    private var free: FreeHandle? { lookup.flatMap { $0.wanted == wantedHandle ? $0.free : nil } }
    var shownHandle: String { chosenHandle ?? free?.handle ?? suggested }
    var isChosenHandleTaken: Bool { chosenHandle != nil && isHandleValid && free?.available == false }

    private var isHandleValid: Bool { chosenHandle.map { $0.wholeMatch(of: /[a-z0-9_]{3,20}/) != nil } ?? true }
    var isBirthDateWrong: Bool { birthDigits.count == 8 && BirthDate.plain(from: birthDigits) == nil }
    var isReady: Bool { (1...40).contains(name.count) && isHandleValid && !isChosenHandleTaken && BirthDate.plain(from: birthDigits) != nil && acceptsTerms }

    /// 입력이 잠깐 멈췄을 때만 묻는다. 확인에 실패해도 가입은 막지 않는다. 최종 판정은 가입 요청이 한다.
    func lookUpHandle() async {
        guard let wanted = wantedHandle, isHandleValid else { return }
        try? await Task.sleep(for: .milliseconds(350))
        guard !Task.isCancelled, let answer = try? await api.send(.freeHandle(wanted: wanted)) else { return }
        lookup = (wanted, answer)
    }

    /// 자동으로 지은 아이디가 그 사이에 겹치면, 고치라고 하지 않고 다른 숫자를 붙여 한 번 더 가입한다.
    func register<Reply>(_ send: (MemberProfile) async throws -> Reply) async throws -> Reply {
        guard let birthDate = BirthDate.plain(from: birthDigits) else { throw APIError.contract("생년월일") }
        func profile(_ handle: String) -> MemberProfile {
            MemberProfile(handle: handle, displayName: name, birthDate: birthDate, acceptTerms: acceptsTerms, marketingConsent: acceptsMarketing)
        }
        if let chosenHandle { return try await send(profile(chosenHandle)) }
        do {
            return try await send(profile(await freeHandle(for: suggested)))
        } catch let error as APIError where error.code == .userHandleTaken {
            return try await send(profile(await freeHandle(for: numbered(suggested))))
        }
    }

    private func freeHandle(for wanted: String) async -> String {
        if let answer = try? await api.send(.freeHandle(wanted: wanted)) { return answer.handle }
        return wanted.count >= 3 ? wanted : numbered(wanted)
    }

    private func numbered(_ base: String) -> String { (base.isEmpty ? "user" : String(base.prefix(HandleSuggestion.maxLength - 4))) + String(Int.random(in: 1000...9999)) }
}
