import SwiftUI

private struct StepHeading: View {
    let title: String
    let message: String

    var body: some View {
        VStack(spacing: 10) {
            Text(title).font(.title.bold()).tracking(-0.3).foregroundStyle(Theme.text).accessibilityAddTraits(.isHeader)
            Text(message).font(.body).foregroundStyle(Theme.secondary)
        }
        .multilineTextAlignment(.center).frame(maxWidth: .infinity)
    }
}

struct AudienceStep: View {
    @Binding var selection: Audience?

    var body: some View {
        VStack(spacing: 24) {
            StepHeading(title: "관람 연령을 골라 주세요", message: "나이에 맞는 작품만 보여 드려요.\n설정에서 언제든 바꿀 수 있어요.")
            AudiencePicker(selection: $selection)
            Text("드림픽소의 모든 작품에는 전체, 12, 15, 19세 등급이 붙어 있어요. 19세 이상 작품은 로그인하고 생년월일을 확인한 뒤에 볼 수 있어요.")
                .font(.footnote).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
        }
    }
}

struct ActivityStep: View {
    var body: some View {
        VStack(spacing: 24) {
            StepHeading(title: "취향에 맞게 추천할까요?", message: "내가 본 작품을 바탕으로 추천 순서를 정하고\n시청 시간을 정리해 드려요.")
            VStack(alignment: .leading, spacing: 20) {
                point("chart.bar.fill", "무엇을 기록하나요", "하루 동안 본 시간, 끝까지 본 작품 수, 좋아요와 댓글 수")
                point("iphone", "어디에 두나요", "이 iPhone 안에만 있어요. 서버나 다른 회사로 보내지 않아요")
                point("clock", "얼마나 두나요", "90일이 지나면 저절로 지워져요. 설정에서 바로 지울 수도 있어요")
            }
            .padding(20).frame(maxWidth: .infinity, alignment: .leading).background(.white.opacity(0.07), in: .rect(cornerRadius: Theme.Radius.large))
            Text("선택 사항이에요. 동의하지 않아도 모든 작품을 볼 수 있고, 추천은 인기순으로 나와요.").font(.footnote).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
        }
    }

    private func point(_ symbol: String, _ title: String, _ text: String) -> some View {
        HStack(alignment: .top, spacing: 14) {
            Image(systemName: symbol).font(.headline).foregroundStyle(Theme.brandBright).frame(width: 30).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 4) {
                Text(title).font(.headline).foregroundStyle(Theme.text)
                Text(text).font(.subheadline).foregroundStyle(Theme.secondary)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

struct AlertStep: View {
    @Binding var topics: Set<AlertTopic>
    let allowsPromotional: Bool

    var body: some View {
        VStack(spacing: 24) {
            StepHeading(title: "어떤 소식을 받을까요?", message: "필요한 것만 골라 받으세요.")
            section("내 소식", AlertTopic.personal)
            if allowsPromotional {
                section("추천과 혜택 (광고성 정보, 선택)", AlertTopic.promotional)
                Text("광고성 알림은 켠 것만 보내고, 밤 9시부터 아침 8시까지는 보내지 않아요. 설정에서 언제든 끌 수 있어요.").font(.footnote).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
            }
        }
    }

    private func section(_ title: String, _ list: [AlertTopic]) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.secondary)
            VStack(spacing: 4) {
                AlertTopicToggles(topics: list, isOn: topics.contains) { topic, isOn in
                    if isOn { topics.insert(topic) } else { topics.remove(topic) }
                }
            }
            .padding(.horizontal, 18).padding(.vertical, 8).background(.white.opacity(0.07), in: .rect(cornerRadius: Theme.Radius.large))
        }
    }
}
