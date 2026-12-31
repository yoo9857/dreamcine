import Foundation
import StoreKit
import StoreKitTest
import Testing
@testable import Ilog

private let canTestPurchases = ProcessInfo.processInfo.isOperatingSystemAtLeast(OperatingSystemVersion(majorVersion: 27, minorVersion: 3, patchVersion: 0))

/// Apple 의 시험용 결제로 실제 구매 과정을 지난다.
/// 시뮬레이터가 Xcode 보다 낮은 버전이면 진짜 App Store 로그인 창이 뜨고 멈추므로 하지 않는다.
@MainActor @Suite(.serialized, .timeLimit(.minutes(1)), .enabled(if: canTestPurchases, "iOS 27.3 이상의 시뮬레이터에서 실행"))
struct VipStoreTests {
    private final class Server { var received: [String] = []; var isDown = false }

    private func session() throws -> SKTestSession {
        let file = URL(filePath: #filePath).deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().appending(path: "Config/Vip.storekit")
        let session = try SKTestSession(contentsOf: file)
        session.resetToDefaultState()
        session.clearTransactions()
        session.disableDialogs = true
        return session
    }

    private func store(_ server: Server) -> VipStore {
        VipStore { if server.isDown { throw APIError.offline } else { server.received.append($0) } }
    }

    @Test func yearlyIsAtLeastTwentyPercentCheaper() async throws {
        let session = try session()
        let store = store(Server())
        await store.load()
        #expect(store.phase == .ready)
        #expect(store.monthly?.price == 12_900)
        #expect(store.yearly?.price == 123_000)
        #expect(store.yearlySaving == 20)
        #expect(store.monthly?.displayPrice.contains("12,900") == true)
        withExtendedLifetime(session) {}
    }

    @Test func savingIsNeverExaggerated() {
        #expect(VipStore.saving(yearly: 123_840, monthly: 12_900) == 20)
        #expect(VipStore.saving(yearly: 124_000, monthly: 12_900) == 19)
        #expect(VipStore.saving(yearly: 154_800, monthly: 12_900) == nil)
    }

    @Test func purchaseCarriesTheAccountToTheServer() async throws {
        let session = try session()
        let server = Server()
        let store = store(server)
        await store.load()
        let account = UUID()
        #expect(try await store.buy(try #require(store.monthly), for: account) == .active)
        #expect(server.received.count == 1)
        // 서버로 간 서명 안에 산 사람의 표식이 들어 있어야 한다.
        let part = try #require(server.received.first).split(separator: ".")[1].replacing("-", with: "+").replacing("_", with: "/")
        let padded = part + String(repeating: "=", count: (4 - part.count % 4) % 4)
        let payload = String(decoding: try #require(Data(base64Encoded: String(padded))), as: UTF8.self)
        #expect(payload.localizedCaseInsensitiveContains(account.uuidString))
        #expect(payload.contains(VipStore.monthlyID))
        // 거래를 끝내는 것은 아래의 재전송 테스트가 본다. 산 지 몇 밀리초 만에 끝내면 시험 환경의 목록이 바뀌지 않을 때가 있다.
        withExtendedLifetime(session) {}
    }

    @Test func aFailedServerLeavesThePurchaseToRetry() async throws {
        let session = try session()
        let server = Server()
        server.isDown = true
        let store = store(server)
        await store.load()
        let account = UUID()
        await #expect(throws: APIError.offline) { _ = try await store.buy(try #require(store.yearly), for: account) }
        #expect(await Self.unfinished(of: account) == 1)

        // 서버가 살아나면 앱이 스스로 다시 보내고 거래를 끝낸다.
        server.isDown = false
        let listening = Task { await store.listen() }
        for _ in 0..<60 where server.received.isEmpty { try await Task.sleep(for: .milliseconds(50)) }
        listening.cancel()
        #expect(server.received.count == 1)
        #expect(await Self.settled(account))
        withExtendedLifetime(session) {}
    }

    /// 끝냈다는 표시는 App Store 쪽에 조금 늦게 반영된다.
    private static func settled(_ account: UUID) async -> Bool {
        for _ in 0..<60 {
            if await unfinished(of: account) == 0 { return true }
            try? await Task.sleep(for: .milliseconds(50))
        }
        return false
    }

    /// 앞선 테스트의 거래가 섞이지 않게 산 사람의 표식으로 가려 센다.
    private static func unfinished(of account: UUID) async -> Int {
        var count = 0
        for await result in Transaction.unfinished where result.unsafePayloadValue.appAccountToken == account { count += 1 }
        return count
    }
}
