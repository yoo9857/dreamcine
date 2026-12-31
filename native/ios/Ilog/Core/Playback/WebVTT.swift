import Foundation

struct SubtitleCue: Equatable, Sendable {
    let start: Double
    let end: Double
    let text: String
}

/// 서버 자막은 HLS 안이 아니라 별도 WebVTT 파일로 온다.
struct WebVTT: Equatable, Sendable {
    let cues: [SubtitleCue]

    init(_ source: String) {
        let normalized = source.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
        cues = normalized.components(separatedBy: "\n\n").compactMap(Self.cue).sorted { $0.start < $1.start }
    }

    static func load(_ url: URL) async -> WebVTT? {
        do {
            let (data, _) = try await URLSession.shared.data(from: url)
            return WebVTT(String(decoding: data, as: UTF8.self))
        } catch {
            Log.player.error("자막을 받지 못함")
            return nil
        }
    }

    /// 0.25초마다 불리므로 처음부터 훑지 않고 이분 탐색한다.
    func text(at time: Double) -> String? {
        var (low, high) = (0, cues.count)
        while low < high {
            let middle = (low + high) / 2
            if cues[middle].start <= time { low = middle + 1 } else { high = middle }
        }
        guard low > 0, time < cues[low - 1].end else { return nil }
        return cues[low - 1].text
    }

    private static func cue(_ block: String) -> SubtitleCue? {
        let lines = block.split(separator: "\n", omittingEmptySubsequences: true).map(String.init)
        guard let index = lines.firstIndex(where: { $0.contains("-->") }) else { return nil }
        let parts = lines[index].components(separatedBy: "-->")
        guard parts.count == 2, let start = seconds(parts[0]), let end = seconds(parts[1]), end > start else { return nil }
        let text = lines[(index + 1)...].joined(separator: "\n")
            .replacing(/<[^>]*>/, with: "")
            .replacingOccurrences(of: "&lt;", with: "<").replacingOccurrences(of: "&gt;", with: ">")
            .replacingOccurrences(of: "&nbsp;", with: " ").replacingOccurrences(of: "&amp;", with: "&")
        return text.isEmpty ? nil : SubtitleCue(start: start, end: end, text: text)
    }

    /// "00:01:02.500", "01:02.500" 뒤에 위치 설정이 붙을 수 있다.
    private static func seconds(_ raw: String) -> Double? {
        guard let stamp = raw.split(whereSeparator: \.isWhitespace).first else { return nil }
        let units = stamp.split(separator: ":").map { Double($0) }
        guard (2...3).contains(units.count), !units.contains(nil) else { return nil }
        return units.compactMap { $0 }.reduce(0) { $0 * 60 + $1 }
    }
}
