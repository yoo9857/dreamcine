import SwiftUI

/// 가로 작품 위쪽의 빈 자리에 놓는 제목. 무슨 작품인지, 왜 나왔는지, 얼마나 긴지가 먼저 보인다.
struct ReelTitle: View {
    let entry: Recommendation
    let player: PlayerModel?
    @Environment(Router.self) private var router

    var body: some View {
        let item = entry.item
        Button { router.open(.watch(EpisodeRef(item))) } label: {
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 8) {
                    PopularBadge(id: item.id, isCompact: true)
                    ReasonChip(text: entry.reasonText)
                }
                Text(item.title).font(.system(size: 34, weight: .heavy)).tracking(-0.6).foregroundStyle(.white)
                    .lineLimit(2).minimumScaleFactor(0.6).multilineTextAlignment(.leading)
                HStack(spacing: 8) {
                    Text(item.workType.label)
                    if let seconds { Text(Format.duration(seconds)).monospacedDigit() }
                    if let age = item.ageRating.badge { AgeMark(text: age) }
                    LikeCount(item: item)
                }
                .font(.subheadline.weight(.semibold)).foregroundStyle(.white.opacity(0.85))
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .buttonStyle(.card)
        .shadow(color: .black.opacity(0.5), radius: 6)
        .accessibilityHint("작품 정보를 봐요")
    }

    private var seconds: Int? { entry.item.durationSec ?? player?.playback?.durationSec }
}

struct ReasonChip: View {
    let text: String
    var body: some View {
        Text(text).font(.caption.weight(.semibold)).foregroundStyle(.white).padding(.horizontal, 10).padding(.vertical, 5).background(.white.opacity(0.18), in: .capsule)
    }
}

struct AgeMark: View {
    let text: String
    var body: some View {
        Text(text).font(.caption2.weight(.bold)).padding(.horizontal, 5).padding(.vertical, 2).overlay { RoundedRectangle(cornerRadius: 4).stroke(.white.opacity(0.7)) }
    }
}
