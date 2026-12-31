import SwiftUI

/// 구독하면 달라지는 것. 실제로 앱이 해 주는 일만 적는다.
enum VipBenefit: CaseIterable, Identifiable {
    case unlimited, noAds, downloads, fullHD, fast, badge
    var id: Self { self }

    var symbol: String {
        switch self {
        case .unlimited: "infinity"
        case .noAds: "nosign"
        case .downloads: "arrow.down.circle.fill"
        case .fullHD: "play.tv.fill"
        case .fast: "bolt.fill"
        case .badge: "crown.fill"
        }
    }

    var title: String {
        switch self {
        case .unlimited: "모든 드라마 무제한"
        case .noAds: "광고 없음"
        case .downloads: "다운로드"
        case .fullHD: "1080p Full HD"
        case .fast: "빠른 재생"
        case .badge: "VIP 배지"
        }
    }

    var detail: String {
        switch self {
        case .unlimited: "포인트 없이 모든 회차를"
        case .noAds: "광고를 볼 일이 없어요"
        case .downloads: "인터넷 없이도 재생"
        case .fullHD: "가장 선명한 화질"
        case .fast: "다음 작품을 미리 준비"
        case .badge: "이름 옆 금색 배지"
        }
    }
}

struct BenefitGrid: View {
    var body: some View {
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible())], spacing: 10) {
            ForEach(VipBenefit.allCases) { benefit in
                HStack(alignment: .top, spacing: 10) {
                    Image(systemName: benefit.symbol).font(.body.weight(.semibold)).foregroundStyle(Theme.vipGradient).frame(width: 24, height: 20)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(benefit.title).font(.subheadline.weight(.bold)).foregroundStyle(Theme.text).lineLimit(1).minimumScaleFactor(0.8)
                        Text(benefit.detail).font(.caption).foregroundStyle(Theme.muted).lineLimit(2)
                    }
                }
                .frame(maxWidth: .infinity, minHeight: 56, alignment: .topLeading).padding(12)
                .background(.white.opacity(0.06), in: .rect(cornerRadius: Theme.Radius.medium))
                .accessibilityElement(children: .combine)
            }
        }
    }
}
