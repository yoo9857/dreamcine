import SwiftUI

struct AlertSettingsView: View {
    @Environment(AlertCenter.self) private var alerts
    @Environment(Preferences.self) private var preferences
    @Environment(Router.self) private var router
    @Environment(\.openURL) private var openURL
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        List {
            if alerts.permission != .allowed { permission.listRowBackground(Theme.elevated) }
            Section("내 소식") { toggles(AlertTopic.personal) }.listRowBackground(Theme.elevated)
            if !preferences.audience.mayBeUnderFourteen {
                Section {
                    toggles(AlertTopic.promotional)
                } header: {
                    Text("추천과 혜택 (광고성 정보)")
                } footer: {
                    Text(consentNote)
                }
                .listRowBackground(Theme.elevated)
            }
        }
        .scrollContentBackground(.hidden).background(Theme.background)
        .navigationTitle("알림").toolbarTitleDisplayMode(.inline)
        .task(id: scenePhase) { await alerts.refreshPermission() }
    }

    private var permission: some View {
        Section {
            Button(alerts.permission == .denied ? "iPhone 설정에서 알림 켜기" : "알림 허용하기") {
                if alerts.permission == .denied {
                    if let url = URL(string: UIApplication.openNotificationSettingsURLString) { openURL(url) }
                } else {
                    Task { await alerts.askPermission() }
                }
            }
            .foregroundStyle(Theme.brandBright)
        } footer: {
            Text("지금은 iPhone에서 ilog 알림이 꺼져 있어, 아래에서 켜도 알림이 오지 않아요.")
        }
    }

    private func toggles(_ topics: [AlertTopic]) -> some View {
        AlertTopicToggles(topics: topics, isOn: alerts.settings.wants) { topic, isOn in
            let before = alerts.settings.allowsPromotional
            alerts.set(topic, isOn)
            // 광고성 정보는 동의나 거부를 처리한 결과를 바로 알려야 한다.
            if topic.isPromotional, alerts.settings.allowsPromotional != before {
                router.say("\(Date.now.formatted(.dateTime.year().month().day().locale(.korean))) 광고성 알림 수신에 \(isOn ? "동의했어요" : "거부 처리했어요").")
            }
            if isOn, alerts.permission == .notAsked { Task { await alerts.askPermission() } }
        }
    }

    private var consentNote: String {
        let rule = "밤 9시부터 아침 8시까지는 보내지 않고, 하루에 한 번을 넘지 않아요."
        guard let date = alerts.settings.promotionalDecidedAt else { return rule }
        return "\(date.formatted(.dateTime.year().month().day().locale(.korean)))에 \(alerts.settings.allowsPromotional ? "수신 동의" : "수신 거부")했어요. \(rule)"
    }
}
