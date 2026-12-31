import SwiftUI

/// 관람 연령과 활동 기록.
struct ViewingSettingsView: View {
    @Environment(Preferences.self) private var preferences
    @Environment(ActivityLog.self) private var activity
    @Environment(Router.self) private var router
    @State private var confirmsClear = false
    @State private var picksTaste = false

    private var tasteSummary: String {
        guard let taste = preferences.taste, !taste.isEmpty else { return "아직 고르지 않았어요. 고르면 좋아하는 장르의 작품이 먼저 나와요." }
        return (Genre.allCases.filter(taste.genres.contains).map(\.label) + WorkType.allCases.filter(taste.formats.contains).map(\.label)).joined(separator: ", ")
    }

    var body: some View {
        @Bindable var preferences = preferences
        ScrollView {
            VStack(alignment: .leading, spacing: 34) {
                VStack(alignment: .leading, spacing: 14) {
                    Text("관람 연령").font(.title3.bold())
                    AudiencePicker(selection: Binding(get: { preferences.audience }, set: { if let audience = $0 { preferences.audience = audience } }))
                    Text("고른 연령보다 높은 등급의 작품은 목록과 검색에 나오지 않아요.").font(.footnote).foregroundStyle(Theme.muted)
                }
                VStack(alignment: .leading, spacing: 14) {
                    Text("추천 취향").font(.title3.bold())
                    Text(tasteSummary).font(.subheadline).foregroundStyle(Theme.secondary)
                    Button("다시 고르기") { picksTaste = true }.buttonStyle(.quiet).accessibilityIdentifier("retake-taste")
                }
                if !preferences.audience.mayBeUnderFourteen {
                    VStack(alignment: .leading, spacing: 14) {
                        Text("활동 기록").font(.title3.bold())
                        Toggle("활동 기록으로 맞춤 추천 받기", isOn: $preferences.recordsActivity).tint(Theme.brand).frame(minHeight: 48)
                        Text("본 시간과 횟수의 하루 합계만 이 iPhone에 90일 동안 남겨요. 서버로 보내지 않아요.").font(.footnote).foregroundStyle(Theme.muted)
                        Button("활동 기록 지우기", role: .destructive) { confirmsClear = true }.buttonStyle(.quiet).disabled(activity.days.isEmpty)
                    }
                }
            }
            .foregroundStyle(Theme.text).padding(Theme.gutter).frame(maxWidth: 560).frame(maxWidth: .infinity)
        }
        .background(Theme.background)
        .navigationTitle("관람과 활동").toolbarTitleDisplayMode(.inline)
        .onChange(of: preferences.audience) {
            if preferences.audience.mayBeUnderFourteen { preferences.recordsActivity = false; activity.clear() }
        }
        .fullScreenCover(isPresented: $picksTaste) {
            TasteSurvey(initial: preferences.taste ?? TasteProfile()) { profile in
                // 다시 고르다 건너뛰면 예전 취향을 지우지 않는다.
                if !profile.isEmpty { preferences.taste = profile; router.say("추천에 새 취향을 반영했어요.") }
                picksTaste = false
            }
        }
        .confirmationDialog("활동 기록을 지울까요?", isPresented: $confirmsClear, titleVisibility: .visible) {
            Button("지우기", role: .destructive) { activity.clear(); router.say("활동 기록을 지웠어요.") }
        }
    }
}
