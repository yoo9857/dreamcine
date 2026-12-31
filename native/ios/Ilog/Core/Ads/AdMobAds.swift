import Foundation
import GoogleMobileAds

/// Google AdMob. 사람이 광고를 보겠다고 누르기 전에는 SDK 를 시작하지 않는다.
/// 맞춤 광고를 끄고 광고 식별자를 묻지 않으므로 추적 허용 창이 필요 없다.
@MainActor
final class AdMobAds: NSObject, RewardedAds {
    private let unitID: String
    private var hasStarted = false
    private var earned = false
    private var closed: CheckedContinuation<Bool, any Error>?
    /// 보여 주는 동안 붙잡아 두지 않으면 광고가 사라진다.
    private var current: RewardedAd?

    init(bundle: Bundle = .main) {
        unitID = bundle.object(forInfoDictionaryKey: "IlogRewardedAdUnit") as? String ?? ""
    }

    var isConfigured: Bool { !unitID.isEmpty }

    func show(for userID: String, audience: Audience) async throws -> Bool {
        guard isConfigured else { throw RewardedAdFailure.notConfigured }
        guard current == nil else { return false }
        await start(for: audience)
        let ad = try await RewardedAd.load(with: unitID, request: Request())
        let options = ServerSideVerificationOptions()
        options.userIdentifier = userID
        ad.serverSideVerificationOptions = options
        ad.fullScreenContentDelegate = self
        (current, earned) = (ad, false)
        defer { current = nil }
        return try await withCheckedThrowingContinuation { continuation in
            closed = continuation
            ad.present(from: nil) { [weak self] in self?.earned = true }
        }
    }

    private func start(for audience: Audience) async {
        let settings = MobileAds.shared.requestConfiguration
        settings.publisherPrivacyPersonalizationState = .disabled
        settings.ageRestrictedTreatment = switch audience {
        case .child, .twelve: .child
        case .fifteen: .teen
        case .adult: .unspecified
        }
        settings.maxAdContentRating = switch audience {
        case .child: .general
        case .twelve: .parentalGuidance
        case .fifteen, .adult: .teen
        }
        guard !hasStarted else { return }
        hasStarted = true
        _ = await MobileAds.shared.start()
    }

    private func finish(_ result: Result<Bool, any Error>) {
        closed?.resume(with: result)
        closed = nil
    }
}

extension AdMobAds: FullScreenContentDelegate {
    func adDidDismissFullScreenContent(_ ad: any FullScreenPresentingAd) { finish(.success(earned)) }
    func ad(_ ad: any FullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: any Error) { finish(.failure(error)) }
}
