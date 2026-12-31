import SwiftUI

extension EnvironmentValues {
    /// 연결된 광고사가 없으면 비어 있고, 광고로 포인트를 받는 버튼도 보이지 않는다.
    @Entry var ads: (any RewardedAds)?
}
