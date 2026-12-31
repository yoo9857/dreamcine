import Foundation
import Testing

/// 폴더 규칙을 사람의 기억이 아니라 테스트가 지킨다. 규칙의 설명은 native/ios/README.md 에 있다.
struct StructureTests {
    struct Source: Sendable { let path: String; let text: String; var layer: String { String(path.prefix { $0 != "/" }) } }

    static let sources: [Source] = {
        let root = URL(filePath: #filePath).deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().appending(path: "Ilog")
        let files = FileManager.default.enumerator(at: root, includingPropertiesForKeys: nil)?.compactMap { $0 as? URL } ?? []
        return files.filter { $0.pathExtension == "swift" }.compactMap { url in
            (try? String(contentsOf: url, encoding: .utf8)).map { Source(path: String(url.path().dropFirst(root.path().count + (root.path().hasSuffix("/") ? 0 : 1))), text: $0) }
        }
    }()

    /// 각 폴더가 선언한 타입 이름.
    private static func types(where matches: (Source) -> Bool) -> Set<String> {
        Set(sources.filter(matches).flatMap { source in
            source.text.matches(of: /(?m)^(?:@\w+(?:\([^)]*\))? )*(?:final )?(?:struct|class|enum|actor|protocol) (\w+)/).map { String($0.1) }
        })
    }

    private func violations(in layers: Set<String>, using forbidden: Set<String>) -> [String] {
        Self.sources.filter { layers.contains($0.layer) }.flatMap { source in
            let words = Set(source.text.split { !$0.isLetter && !$0.isNumber && $0 != "_" }.map(String.init))
            return words.intersection(forbidden).sorted().map { "\(source.path) → \($0)" }
        }
    }

    @Test func sourcesAreFound() { #expect(Self.sources.count > 50) }

    @Test func onlyKnownFoldersExist() {
        let known: Set = ["App", "Core", "DesignSystem", "Features", "Navigation", "Shared"]
        #expect(Set(Self.sources.map(\.layer)).subtracting(known) == [])
    }

    @Test func coreKnowsNoScreens() {
        #expect(Self.sources.filter { $0.layer == "Core" && $0.text.contains("import SwiftUI") }.map(\.path) == [])
        let upper = Self.types { ["Features", "Shared", "Navigation", "DesignSystem", "App"].contains($0.layer) }
        #expect(violations(in: ["Core"], using: upper) == [])
    }

    @Test func designSystemKnowsNoFeatures() {
        let upper = Self.types { ["Features", "Shared", "Navigation", "App"].contains($0.layer) }
        #expect(violations(in: ["DesignSystem"], using: upper) == [])
    }

    @Test func sharedPartsDoNotDependOnFeatures() {
        #expect(violations(in: ["Shared", "Navigation"], using: Self.types { $0.layer == "Features" }) == [])
    }

    /// 화면끼리는 `Route` 로만 이어진다. 프로필이 시청 화면의 부품을 직접 가져다 쓰기 시작하면 떼어 낼 수 없게 된다.
    @Test func featuresDoNotReachIntoEachOther() {
        let names = Set(Self.sources.filter { $0.layer == "Features" }.compactMap { $0.path.split(separator: "/").dropFirst().first.map(String.init) })
        for name in names {
            let others = Self.types { $0.layer == "Features" && !$0.path.hasPrefix("Features/\(name)/") }
            let mine = Self.sources.filter { $0.path.hasPrefix("Features/\(name)/") }
            for source in mine {
                let words = Set(source.text.split { !$0.isLetter && !$0.isNumber && $0 != "_" }.map(String.init))
                #expect(words.intersection(others) == [], "\(source.path)")
            }
        }
    }

    @Test func screensDoNotTalkToTheNetworkDirectly() {
        #expect(violations(in: ["Features", "Shared", "DesignSystem", "Navigation"], using: ["URLSession", "JSONDecoder"]) == [])
    }

    /// 외부 라이브러리는 광고사 하나뿐이고, 그것을 아는 파일도 하나뿐이다.
    @Test func onlyOneFileKnowsTheAdNetwork() {
        #expect(Self.sources.filter { $0.text.contains("import GoogleMobileAds") }.map(\.path) == ["Core/Ads/AdMobAds.swift"])
        #expect(violations(in: ["Features", "Shared"], using: ["AdMobAds", "FakeAds"]) == [])
    }

    /// 앱 ID 가 비었거나 틀리면 출시한 앱이 켜지자마자 꺼진다. 예시 ID 로는 진짜 광고를 켤 수 없다.
    @Test(arguments: ["Debug", "Release"]) func adSettingsCannotCrashTheApp(name: String) throws {
        let file = URL(filePath: #filePath).deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().appending(path: "Config/\(name).xcconfig")
        let text = try String(contentsOf: file, encoding: .utf8)
        func value(_ key: String) -> String { text.split(separator: "\n").last { $0.hasPrefix("\(key) =") }.map { String($0.dropFirst(key.count + 2)).trimmingCharacters(in: .whitespaces) } ?? "" }
        let (app, unit) = (value("ADMOB_APP_ID"), value("ADMOB_REWARDED_UNIT"))
        #expect(app.wholeMatch(of: /ca-app-pub-\d{16}~\d{10}/) != nil)
        if !unit.isEmpty { #expect(app.dropLast(11) == unit.dropLast(11), "앱 ID 와 광고 단위의 게시자가 다르다") }
    }

    @Test func filesStaySmall() {
        #expect(Self.sources.filter { $0.text.split(separator: "\n", omittingEmptySubsequences: false).count > 250 }.map(\.path) == [])
    }
}
