import Foundation
import Observation
import StoreKit

/// App Store 의 VIP 상품. 가격은 스토어가 준 것만 보여 주고, 산 것은 서버가 확인해야 켜진다.
@MainActor @Observable
final class VipStore {
    enum Phase: Equatable { case idle, loading, ready, unavailable }
    enum Outcome: Equatable { case active, waitingForApproval, cancelled }

    nonisolated static let monthlyID = "kr.signpost.ilog.vip.monthly"
    nonisolated static let yearlyID = "kr.signpost.ilog.vip.yearly"

    private(set) var phase: Phase = .idle
    private(set) var monthly: Product?
    private(set) var yearly: Product?

    private let register: (String) async throws -> Void
    init(register: @escaping (String) async throws -> Void) { self.register = register }

    func load() async {
        guard phase != .loading, phase != .ready else { return }
        phase = .loading
        let products = (try? await Product.products(for: [Self.monthlyID, Self.yearlyID])) ?? []
        monthly = products.first { $0.id == Self.monthlyID }
        yearly = products.first { $0.id == Self.yearlyID }
        phase = products.isEmpty ? .unavailable : .ready
    }

    /// 1년을 다달이 냈을 때와 견준 할인율. 부풀려 보이지 않게 내림한다.
    var yearlySaving: Int? { monthly.flatMap { monthly in yearly.flatMap { Self.saving(yearly: $0.price, monthly: monthly.price) } } }

    static func saving(yearly: Decimal, monthly: Decimal) -> Int? {
        let full = monthly * 12
        guard full > 0, yearly > 0, yearly < full else { return nil }
        let percent = NSDecimalNumber(decimal: (full - yearly) / full * 100).doubleValue
        return Int(percent.rounded(.down))
    }

    func buy(_ product: Product, for account: UUID) async throws -> Outcome {
        switch try await product.purchase(options: [.appAccountToken(account)]) {
        case .success(let result):
            try await deliver(result)
            return .active
        case .pending: return .waitingForApproval
        case .userCancelled: return .cancelled
        @unknown default: return .cancelled
        }
    }

    /// 다른 기기에서 샀거나 앱을 다시 깔았을 때. 살아 있는 구독이 있었는지 답한다.
    func restore() async throws -> Bool {
        try await AppStore.sync()
        var found = false
        for await result in Transaction.currentEntitlements where Self.isVip(result) {
            try await deliver(result)
            found = true
        }
        return found
    }

    /// 갱신, 보호자 승인, 결제 직후 앱이 꺼진 경우가 여기로 온다.
    func listen() async {
        await redeliver()
        for await result in Transaction.updates where Self.isVip(result) { try? await deliver(result) }
    }

    /// 서버가 아직 받지 못한 구매를 다시 보낸다.
    func redeliver() async {
        for await result in Transaction.unfinished where Self.isVip(result) { try? await deliver(result) }
    }

    private static func isVip(_ result: VerificationResult<Transaction>) -> Bool { [monthlyID, yearlyID].contains(result.unsafePayloadValue.productID) }

    /// 서버가 받아들인 뒤에만 거래를 끝낸다. 실패하면 거래가 남아 있어 다음 실행 때 다시 보낸다.
    private func deliver(_ result: VerificationResult<Transaction>) async throws {
        let transaction = try result.payloadValue
        try await register(result.jwsRepresentation)
        await transaction.finish()
    }
}
