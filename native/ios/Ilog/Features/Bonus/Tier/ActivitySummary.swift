import Charts
import SwiftUI

/// 이번 주 내 활동. 동의한 사람에게만 보인다.
struct ActivitySummary: View {
    @Environment(ActivityLog.self) private var activity
    @Environment(Preferences.self) private var preferences
    @Environment(Router.self) private var router

    var body: some View {
        VStack(spacing: 14) {
            SectionHeader(title: "이번 주 내 활동")
            Group {
                if preferences.recordsActivity { report } else { invitation }
            }
            .padding(18).frame(maxWidth: .infinity, alignment: .leading).background(Theme.elevated, in: .rect(cornerRadius: Theme.Radius.large)).padding(.horizontal, 16)
        }
    }

    private var report: some View {
        let week = activity.week()
        let minutes = week.reduce(0) { $0 + $1.day.watchSeconds } / 60
        return VStack(alignment: .leading, spacing: 18) {
            HStack(spacing: 0) {
                fact(minutes < 1 ? "0분" : "\(Int(minutes))분", "본 시간")
                fact("\(week.reduce(0) { $0 + $1.day.completed })편", "끝까지 본 작품")
                fact("\(activity.streak())일", "이어서 본 날")
            }
            Chart(week, id: \.date) { entry in
                BarMark(x: .value("요일", entry.date, unit: .day), y: .value("분", entry.day.watchSeconds / 60), width: .ratio(0.55))
                    .foregroundStyle(Theme.brandBright.gradient).cornerRadius(5)
                    .accessibilityLabel(entry.date.formatted(.dateTime.weekday(.wide).locale(.korean))).accessibilityValue("\(Int(entry.day.watchSeconds / 60))분")
            }
            .chartXAxis { AxisMarks(values: .stride(by: .day)) { _ in AxisValueLabel(format: .dateTime.weekday(.narrow).locale(.korean), centered: true).foregroundStyle(Theme.muted) } }
            .chartYAxis(.hidden)
            .chartYScale(domain: 0...max(1, (week.map(\.day.watchSeconds).max() ?? 0) / 60))
            .frame(height: 110)
        }
    }

    private func fact(_ value: String, _ label: String) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(value).font(.title2.bold()).monospacedDigit().foregroundStyle(Theme.text)
            Text(label).font(.caption).foregroundStyle(Theme.muted)
        }
        .frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine)
    }

    private var invitation: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("본 시간과 이어서 본 날을 모아 볼 수 있어요. 기록은 이 iPhone에만 남아요.").font(.subheadline).foregroundStyle(Theme.secondary)
            Button("활동 기록 켜기") { router.open(.viewingSettings) }.buttonStyle(.quiet)
        }
    }
}
