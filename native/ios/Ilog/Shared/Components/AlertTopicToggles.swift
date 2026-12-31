import SwiftUI

/// 알림 종류 스위치. 첫 실행과 설정이 같은 것을 쓴다.
struct AlertTopicToggles: View {
    let topics: [AlertTopic]
    let isOn: (AlertTopic) -> Bool
    let onChange: (AlertTopic, Bool) -> Void

    var body: some View {
        ForEach(topics) { topic in
            Toggle(isOn: Binding(get: { isOn(topic) }, set: { onChange(topic, $0) })) {
                Label { Text(topic.label).foregroundStyle(Theme.text) } icon: { Image(systemName: topic.symbol).foregroundStyle(Theme.brandBright) }
            }
            .tint(Theme.brand).frame(minHeight: 48)
            .accessibilityIdentifier("topic-\(topic.rawValue)")
        }
    }
}
