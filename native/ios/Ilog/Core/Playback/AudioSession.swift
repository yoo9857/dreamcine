import AVFoundation

enum AudioSession {
    /// 무음 스위치가 켜져 있어도 영상 소리는 나와야 한다. 재생을 시작할 때만 켜서 다른 앱의 음악을 미리 끊지 않는다.
    @MainActor static func activate() {
        do {
            try AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback)
            try AVAudioSession.sharedInstance().setActive(true)
        } catch {
            Log.player.error("오디오 세션 준비 실패: \(error.localizedDescription, privacy: .public)")
        }
    }
}
