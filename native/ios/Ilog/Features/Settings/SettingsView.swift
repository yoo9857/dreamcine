import SwiftUI

struct SettingsView: View {
    @Environment(SessionStore.self) private var session
    @Environment(EngagementStore.self) private var engagement
    @Environment(Preferences.self) private var preferences
    @Environment(AlertCenter.self) private var alerts
    @AppStorage(PlayerModel.dataSaverKey) private var savesData = false

    var body: some View {
        List {
            Section {
                NavigationLink(value: Route.alertSettings) { LabeledContent("알림", value: alerts.permission == .allowed && !alerts.settings.topics.isEmpty ? "켜짐" : "꺼짐") }
                NavigationLink(value: Route.viewingSettings) { LabeledContent("관람 연령과 활동 기록", value: preferences.audience.ageLabel) }
            }
            .rowStyle()
            Section("재생") { Toggle("셀룰러에서 데이터 절약", isOn: $savesData).tint(Theme.brand) }.rowStyle()
            if let me = session.me {
                Section("계정") { LabeledContent("이메일", value: me.email); LabeledContent("아이디", value: "@\(me.handle)") }.rowStyle()
                CommunicationSection().rowStyle()
                Section("안전") { NavigationLink { BlockedView() } label: { LabeledContent("차단한 사람", value: "\(engagement.blocked.count)명") } }.rowStyle()
            }
            Section {
                Link("공지사항", destination: Links.notices)
                Link("공모전과 영화제", destination: Links.openCalls)
                Link("이용약관", destination: Links.terms)
                Link("개인정보 처리방침", destination: Links.privacy)
                Link("문의하기", destination: Links.support)
            } header: { Text("도움말") } footer: { if session.me == nil { Text("버전 \(Self.version)") } }
            .rowStyle()
            if session.me != nil {
                Section { NavigationLink { DeleteAccountView() } label: { Text("계정 삭제").foregroundStyle(Theme.danger) } } footer: { Text("버전 \(Self.version)") }.rowStyle()
            }
        }
        .foregroundStyle(Theme.text)
        .scrollContentBackground(.hidden)
        .navigationTitle("설정").toolbarTitleDisplayMode(.inline)
    }

    private static let version: String = {
        let info = Bundle.main.infoDictionary
        return "\(info?["CFBundleShortVersionString"] as? String ?? "") (\(info?["CFBundleVersion"] as? String ?? ""))"
    }()
}

private extension View {
    func rowStyle() -> some View { listRowBackground(Theme.elevated) }
}
