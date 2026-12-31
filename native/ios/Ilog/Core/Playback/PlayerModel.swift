import AVFoundation
import Observation

/// 재생 하나를 책임진다. 시청 화면과 바로보기가 같은 엔진을 쓴다.
@MainActor @Observable
final class PlayerModel {
    enum Phase: Equatable {
        case idle, loading, ready
        case needsAgeConfirmation
        case failed(message: String, canRetry: Bool)
    }

    let episodeID: String
    let player = AVPlayer()
    private(set) var phase: Phase = .idle
    private(set) var playback: Playback?
    private(set) var position = 0.0
    private(set) var isPlaying = false
    private(set) var hasEnded = false
    /// 이어보기로 시작했다면 그 위치. "처음부터" 를 권할 때 쓴다.
    private(set) var resumedFrom: Int?
    let subtitles = SubtitleStream()
    private(set) var quality: Rendition?
    /// 전체 화면이나 PiP 중에는 화면이 가려져도 멈추지 않는다.
    var isDetached = false
    var isLooping = false
    /// 훑어보기의 소리 없는 재생. 조회수와 시청 기록에 넣지 않는다.
    var isPreview = false { didSet { reporter.isPaused = isPreview } }
    var isMuted = false { didSet { player.isMuted = isMuted } }
    private(set) var isBuffering = false
    private(set) var isFast = false
    /// 열지 않은 회차의 앞부분을 다 봤다.
    private(set) var isLocked = false
    private var isUnlocked = false
    /// 미리 받아 두는 길이. VIP 는 더 길게 받아 기다림을 줄인다.
    var warmSeconds = 2.0

    private let api: APIClient
    let reporter: WatchReporter
    private var wantsToPlay = false
    /// 보겠다고 한 때. 첫 장면이 움직이면 잰 뒤 비운다.
    private var askedAt: ContinuousClock.Instant?
    private var hasPlayed = false
    private var observers: [any Sendable] = []
    var localFile: URL?  // 기기에 받아 둔 영상. 있으면 주소 대신 이것을 튼다.

    static let dataSaverKey = "ilog.cellularDataSaver"

    init(episodeID: String, api: APIClient, isSignedIn: @escaping () -> Bool, onWatched: @escaping (WatchReporter.Watched) -> Void = { _ in }) {
        self.episodeID = episodeID
        self.api = api
        reporter = WatchReporter(episodeID: episodeID, api: api, isSignedIn: isSignedIn, onWatched: onWatched)
        observePlayer()
    }

    var duration: Double { Double(playback?.durationSec ?? 0) }
    var progress: Double { duration > 0 ? min(1, max(0, position / duration)) : 0 }
    var remaining: Double { max(0, duration - position) }

    // MARK: 불러오기

    /// `autoplay` 가 거짓이면 첫 장면까지만 받아 둔다. 다음 영상으로 넘겼을 때 기다림이 없다.
    func load(title: String, resumeAt start: Double? = nil, autoplay: Bool = true, known: Playback? = nil) async {
        wantsToPlay = autoplay
        if autoplay { askedAt = .now }
        guard phase != .loading else { return }
        phase = .loading
        do {
            let playback = if let known { known } else { try await api.send(.playback(episodeID)) }
            self.playback = playback
            // 서버 기록이 다른 기기까지 아우르므로 먼저 쓰고, 없으면 이 기기의 기록을 쓴다.
            let from = playback.startAtSec > 0 ? Double(playback.startAtSec) : start ?? 0
            let end = previewEnd ?? Double(playback.durationSec) - 2
            begin(playback, title: title, at: from < end ? from : 0)
        } catch {
            guard let failure = APIError.from(error) else { phase = .idle; return }
            phase = failure.code == .permAgeRestricted
                ? .needsAgeConfirmation
                : .failed(message: failure.userMessage, canRetry: failure.isTransient || failure.code == .assetNotReady)
        }
    }

    /// 끊긴 자리에서 다시 잇는다. 주소가 바뀌었을 수 있어 재생 정보부터 새로 받는다.
    func retry(title: String) async { await load(title: title, resumeAt: position > 0 ? position : nil) }

    private func begin(_ playback: Playback, title: String, at start: Double) {
        let item = AVPlayerItem(asset: AVURLAsset(url: localFile ?? playback.masterUrl))
        item.externalMetadata = NowPlayingInfo.items(title: title)
        if UserDefaults.standard.bool(forKey: Self.dataSaverKey) { item.preferredPeakBitRateForExpensiveNetworks = 1_200_000 }
        // 아직 보지 않는 영상은 첫 부분만 받아 데이터를 아낀다.
        if !wantsToPlay { item.preferredForwardBufferDuration = warmSeconds }
        observe(item)
        hasEnded = false
        player.replaceCurrentItem(with: item)
        limitQuality(item)
        if start > 0 {
            seek(to: start)
            if !isPreview { resumedFrom = Int(start) }
        }
        phase = .ready
        let tracks = playback.subtitles ?? []
        subtitles.select(tracks.first(where: \.isDefault) ?? tracks.first { $0.language == "ko" })
        if wantsToPlay { play() }
    }

    // MARK: 조작

    func play() {
        wantsToPlay = true
        if askedAt == nil, !hasPlayed { askedAt = .now }
        guard phase == .ready, !isLocked else { return }
        // 소리 없는 재생이 듣고 있던 음악을 끊으면 안 된다.
        if !isMuted { AudioSession.activate() }
        player.currentItem?.preferredForwardBufferDuration = 0
        if hasEnded { seek(to: 0) }
        player.play()
    }

    func pause() {
        wantsToPlay = false
        player.pause()
        // 멈춤 신호를 기다리면 화면과 함께 이 객체가 먼저 사라져 이어보기 위치를 잃을 수 있다.
        saveProgress()
    }

    /// 누르고 있는 동안만 2배속.
    func setFast(_ fast: Bool) {
        guard isFast != fast, isPlaying || !fast else { return }
        isFast = fast
        if isPlaying { player.rate = fast ? 2 : 1 }
    }

    func togglePlay() { isPlaying ? pause() : play() }

    func seek(to seconds: Double) {
        position = seconds
        hasEnded = false
        let tolerance = CMTime(value: 1, timescale: 10)
        player.seek(to: CMTime(seconds: seconds, preferredTimescale: 600), toleranceBefore: tolerance, toleranceAfter: tolerance)
    }

    func startOver() { resumedFrom = nil; seek(to: 0); play() }
    func dismissResumeNotice() { resumedFrom = nil }

    func leaveScreen() { if !isDetached { pause() } }

    /// `nil` 은 자동. 회선에 맞춰 스스로 고르게 둔다.
    func select(quality rendition: Rendition?) {
        quality = rendition
        player.currentItem.map(limitQuality)
    }

    /// 자동이어도 볼 수 있는 가장 높은 화질을 넘지 않는다.
    private func limitQuality(_ item: AVPlayerItem) {
        let top = quality ?? (playback?.lockedQuality == nil ? nil : playback?.allowedRenditions.max { $0.height < $1.height })
        item.preferredMaximumResolution = top.map { CGSize(width: $0.width, height: $0.height) } ?? .zero
    }

    // MARK: 열기

    private var previewEnd: Double? { isUnlocked || localFile != nil ? nil : playback?.previewEnd }

    /// 서버가 이 회차를 열어 주었다. 멈춘 자리에서 이어 본다.
    func unlock() {
        (isUnlocked, isLocked) = (true, false)
        play()
    }

    /// 보는 도중에 구독하거나 구독이 끝났다. 영상은 그대로 두고 화질과 잠금만 새로 맞춘다.
    func refreshAccess() async {
        guard phase == .ready, localFile == nil, let fresh = try? await api.send(.playback(episodeID)) else { return }
        playback = fresh
        player.currentItem.map(limitQuality)
        if isLocked, fresh.previewEnd == nil { unlock() }
    }

    /// 훑어보기는 처음으로 돌아가고, 보고 있던 영상은 멈춰 여는 방법을 묻는다.
    private func reachedPreviewEnd() {
        if isPreview { seek(to: 0); return }
        pause()
        isLocked = true
        if isDetached { subtitles.say("미리보기가 끝났어요. 전체 화면을 닫으면 이어 볼 수 있어요.") }
    }

    // MARK: 관찰

    private func observePlayer() {
        let token = player.addPeriodicTimeObserver(forInterval: CMTime(value: 1, timescale: 4), queue: .main) { [weak self] time in
            MainActor.assumeIsolated { self?.tick(time.seconds) }
        }
        observers.append(TimeObservation(player: player, token: token))
        let status = player.observe(\.timeControlStatus) { [weak self] player, _ in
            let status = player.timeControlStatus
            Task { @MainActor in self?.statusChanged(to: status) }
        }
        observers.append(KeyValueObservation(status))
    }

    private func observe(_ item: AVPlayerItem) {
        observers.removeAll { $0 is ItemObservation }
        observers.append(ItemObservation(
            item: item,
            onFail: { [weak self] in self?.fail($0) },
            onEnd: { [weak self] in self?.finish() }
        ))
    }

    private func statusChanged(to status: AVPlayer.TimeControlStatus) {
        if status == .playing, let start = askedAt { Speed.report("재생 시작", since: start); (askedAt, hasPlayed) = (nil, true) }
        let playing = status != .paused
        if isPlaying != playing { isPlaying = playing }
        let waiting = status == .waitingToPlayAtSpecifiedRate
        if isBuffering != waiting { isBuffering = waiting }
        if !playing { saveProgress() }
    }

    private func tick(_ now: Double) {
        guard now.isFinite, phase == .ready else { return }
        position = now
        if let previewEnd, now >= previewEnd { reachedPreviewEnd(); return }
        subtitles.tick(now)
        reporter.tick(at: now, of: playback?.durationSec ?? 0, isPlaying: player.timeControlStatus == .playing)
    }

    private func finish() {
        guard let total = playback?.durationSec else { return }
        reporter.finish(duration: total)
        if isLooping { seek(to: 0); player.play() } else { hasEnded = true }
    }

    private func fail(_ reason: String) {
        Log.player.error("재생 실패 \(self.episodeID, privacy: .public): \(reason, privacy: .public)")
        phase = .failed(message: "영상을 재생하지 못했어요. 연결을 확인하고 다시 시도해 주세요.", canRetry: true)
    }

    // MARK: 시청 기록

    func saveProgress() {
        if !hasEnded { reporter.save(at: player.currentTime().seconds, of: playback?.durationSec ?? 0) }
    }
}
