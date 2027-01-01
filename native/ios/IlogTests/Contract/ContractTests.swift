import Foundation
import Testing
@testable import Ilog

/// 서버 정의(packages/core)와 앱 모델을 필드 단위로 견준다.
/// 서버에 값이 생겼는데 앱이 모르면 여기서 실패한다.
struct ContractTests {
    private static let root = URL(filePath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
    private static func core(_ path: String) throws -> String {
        try String(contentsOf: root.appending(path: "../../../packages/core/src/\(path)").standardized, encoding: .utf8)
    }

    // MARK: 열거형

    private func serverValues(_ name: String) throws -> Set<String> {
        let source = try Self.core("enums.ts")
        let pattern = try Regex("export const \(name) = \\[([^\\]]*)\\]", as: (Substring, Substring).self)
        let body = try #require(source.firstMatch(of: pattern)?.output.1, "\(name) 을 enums.ts 에서 찾지 못함")
        return Set(body.matches(of: /'(\w+)'/).map { String($0.1) })
    }

    private func expectSame<T: RawRepresentable & CaseIterable>(_ type: T.Type, _ name: String) throws where T.RawValue == String {
        let mine = Set(type.allCases.map(\.rawValue)).subtracting(["unknown"])
        #expect(mine == (try serverValues(name)), "\(name)")
    }

    @Test func enumsMatchTheServer() throws {
        try expectSame(AgeRating.self, "AgeRating")
        try expectSame(WorkType.self, "WorkType")
        try expectSame(EpisodeStatus.self, "EpisodeStatus")
        try expectSame(MemberTier.self, "MemberTier")
        try expectSame(UserRole.self, "UserRole")
        try expectSame(UserStatus.self, "UserStatus")
        try expectSame(DmPolicy.self, "DmPolicy")
        try expectSame(NotificationKind.self, "NotifType")
        try expectSame(ReportReason.self, "ReportReason")
        try expectSame(PointHistoryEntry.Kind.self, "PointEntryKind")
        try expectSame(Mission.Kind.self, "MissionKind")
        try expectSame(StoreKind.self, "StoreKind")
    }

    @Test func everyErrorCodeIsKnown() throws {
        let codes = try Self.core("errors/codes.ts").matches(of: /'(E_\w+)'/).map { String($0.1) }
        #expect(codes.count > 50)
        #expect(codes.filter { ErrorCode(rawValue: $0) == nil } == [])
    }

    @Test func bonusRulesMatchTheServer() throws {
        let rules = try Self.core("rules/member-tier.ts")
        func number(_ text: Substring) -> Int? { Int(text.replacingOccurrences(of: "_", with: "")) }
        for activity in TierPolicy.Activity.allCases {
            let pattern = try Regex("\\b\(activity.rawValue): \\{ weight: ([\\d_]+), cap: ([\\d_]+) \\}", as: (Substring, Substring, Substring).self)
            let match = try #require(rules.firstMatch(of: pattern)?.output, "\(activity.rawValue)")
            #expect(number(match.1) == activity.weight, "\(activity.rawValue)")
            #expect(number(match.2) == activity.cap, "\(activity.rawValue)")
        }
        let entitlements = try Self.core("rules/entitlements.ts")
        for tier in MemberTier.allCases {
            let floor = try Regex("tier: '\(tier.rawValue)', minPoints: ([\\d_]+)", as: (Substring, Substring).self)
            #expect(number(try #require(rules.firstMatch(of: floor)?.output.1)) == TierPolicy.minimumPoints(tier))
            let share = try Regex("\(tier.rawValue): \\{[^}]*hourlyCount: (\\d+),[^}]*seriesMax: ([\\w.]+)", as: (Substring, Substring, Substring).self)
            let match = try #require(entitlements.firstMatch(of: share)?.output)
            #expect(number(match.1) == TierPolicy.allowance(tier).hourlyUploads)
            if let series = number(match.2) { #expect(series == TierPolicy.allowance(tier).series) }
        }
        #expect(try Self.core("limits.ts").contains("SERIES_PER_USER: \(TierPolicy.allowance(.diamond).series),"))
    }

    // MARK: 필드

    struct Pair: Sendable, CustomTestStringConvertible {
        let file: String, schema: String, model: String
        /// 앱이 일부러 보내지 않는 칸. 서버가 필수로 바꾸면 테스트가 실패한다.
        var omitted: Set<String> = []
        var testDescription: String { schema }
    }

    static let pairs: [Pair] = [
        .init(file: "user.schema.ts", schema: "PublicUserSchema", model: "PublicUser"),
        .init(file: "feed.schema.ts", schema: "FeedItemSchema", model: "FeedItem"),
        .init(file: "series.schema.ts", schema: "SeriesResponseSchema", model: "Series"),
        .init(file: "episode.schema.ts", schema: "EpisodeResponseSchema", model: "Episode"),
        .init(file: "playback.schema.ts", schema: "PlaybackResponseSchema", model: "Playback"),
        .init(file: "playback.schema.ts", schema: "PlaybackRenditionSchema", model: "Rendition"),
        .init(file: "playback.schema.ts", schema: "PlaybackAccessSchema", model: "PlaybackAccess"),
        .init(file: "rewards.schema.ts", schema: "RewardsSchema", model: "Rewards"),
        .init(file: "rewards.schema.ts", schema: "RewardClaimSchema", model: "RewardClaim"),
        .init(file: "rewards.schema.ts", schema: "EpisodeUnlockSchema", model: "EpisodeUnlock"),
        .init(file: "rewards.schema.ts", schema: "PointHistoryEntrySchema", model: "PointHistoryEntry"),
        .init(file: "subtitle-track.schema.ts", schema: "SubtitleTrackResponseSchema", model: "SubtitleTrack"),
        .init(file: "comment.schema.ts", schema: "CommentResponseSchema", model: "Comment"),
        .init(file: "message.schema.ts", schema: "ConversationSummarySchema", model: "Conversation"),
        .init(file: "message.schema.ts", schema: "ConversationDetailSchema", model: "ConversationDetail"),
        .init(file: "message.schema.ts", schema: "MessageResponseSchema", model: "DirectMessage"),
        .init(file: "message.schema.ts", schema: "StartConversationResponseSchema", model: "StartedConversation"),
        .init(file: "auth.schema.ts", schema: "SignupSchema", model: "SignupForm", omitted: ["gender", "signupPurpose", "country"]),
        .init(file: "auth.schema.ts", schema: "SignupSchema", model: "MemberProfile", omitted: ["email", "password", "gender", "signupPurpose", "country"]),
    ]

    private static let swiftSources: String = {
        let models = root.appending(path: "../Ilog/Core/Models").standardized
        let files = FileManager.default.enumerator(at: models, includingPropertiesForKeys: nil)?.compactMap { $0 as? URL } ?? []
        return files.filter { $0.pathExtension == "swift" }.compactMap { try? String(contentsOf: $0, encoding: .utf8) }.joined(separator: "\n")
    }()

    @Test(arguments: pairs) func modelReadsEveryServerField(pair: Pair) throws {
        let source = try Self.core("schemas/\(pair.file)")
        let start = try #require(source.range(of: "export const \(pair.schema) ="), "스키마가 없음")
        let end = try #require(source.range(of: "\n})", range: start.upperBound..<source.endIndex))
        let fields = Set(source[start.upperBound..<end.lowerBound].matches(of: /(?m)^  (\w+):\s/).map { String($0.1) })
        #expect(!fields.isEmpty)

        let head = try #require(Self.swiftSources.range(of: "struct \(pair.model): "))
        let tail = try #require(Self.swiftSources.range(of: "\n}", range: head.upperBound..<Self.swiftSources.endIndex))
        let mine = Set(Self.swiftSources[head.upperBound..<tail.lowerBound].matches(of: /(?m)^    (?:let|var) (\w+)/).map { String($0.1) })
        #expect(fields.subtracting(mine) == pair.omitted, "\(pair.model) 이 읽지 않는 서버 필드")
        for name in pair.omitted.subtracting(["email", "password"]) {
            #expect(source.contains(try Regex("(?m)^  \(name): .*\\.optional\\(\\),$")), "\(name) 이 필수가 됨")
        }
    }

    @Test func storeProductsMatchTheServer() throws {
        let rules = try Self.core("rules/rewards.ts")
        #expect(rules.contains("monthly: '\(VipStore.monthlyID)'"))
        #expect(rules.contains("yearly: '\(VipStore.yearlyID)'"))
        #expect(rules.contains("WATCH_REPORT_MAX_SEC = \(WatchReports.most)"))
    }

    /// 이름이 같으면 웹과 앱이 같은 아이디를 권해야 한다.
    @Test func handleSuggestionsMatchTheServer() throws {
        let cases = try Self.core("rules/handle-suggestion.test.ts").matches(of: /\['([^']+)', '([a-z0-9_]+)'\]/)
        #expect(cases.count >= 8)
        for example in cases { #expect(HandleSuggestion.make(from: String(example.1)) == String(example.2)) }
        #expect(HandleSuggestion.make(from: "山田 花子") == "")
        #expect(HandleSuggestion.make(from: "Midnight Cinema Collective") == "midnight_cinema")
        for code in 0xAC00...0xD7A3 { #expect(HandleSuggestion.make(from: String(UnicodeScalar(UInt32(code))!)).wholeMatch(of: /[a-z]+/) != nil) }
    }
}
