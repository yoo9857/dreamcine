import AVKit
import SwiftUI

/// 시스템 플레이어를 그대로 쓴다. 전체 화면, PiP, AirPlay, 배속, 접근성을 Apple 이 유지해 준다.
struct PlayerSurface: UIViewControllerRepresentable {
    let model: PlayerModel

    func makeCoordinator() -> Coordinator { Coordinator(model: model) }

    func makeUIViewController(context: Context) -> AVPlayerViewController {
        let controller = AVPlayerViewController()
        controller.player = model.player
        controller.delegate = context.coordinator
        controller.allowsPictureInPicturePlayback = true
        controller.canStartPictureInPictureAutomaticallyFromInline = true
        controller.videoGravity = .resizeAspect
        controller.view.backgroundColor = .black
        if let overlay = controller.contentOverlayView { context.coordinator.label.attach(to: overlay) }
        return controller
    }

    func updateUIViewController(_ controller: AVPlayerViewController, context: Context) {
        context.coordinator.label.show(model.subtitles.text, language: model.subtitles.track?.language)
    }

    @MainActor
    final class Coordinator: NSObject, @MainActor AVPlayerViewControllerDelegate {
        let model: PlayerModel
        let label = SubtitleLabel()
        private var isFullScreen = false { didSet { sync() } }
        private var isInPictureInPicture = false { didSet { sync() } }

        init(model: PlayerModel) { self.model = model }

        private func sync() { model.isDetached = isFullScreen || isInPictureInPicture }

        func playerViewController(_ controller: AVPlayerViewController, willBeginFullScreenPresentationWithAnimationCoordinator coordinator: any UIViewControllerTransitionCoordinator) {
            isFullScreen = true
        }

        func playerViewController(_ controller: AVPlayerViewController, willEndFullScreenPresentationWithAnimationCoordinator coordinator: any UIViewControllerTransitionCoordinator) {
            // 시스템은 전체 화면을 닫을 때 영상을 멈춘다. 보고 있었다면 이어서 재생한다.
            let wasPlaying = model.player.timeControlStatus != .paused
            coordinator.animate(alongsideTransition: nil) { [weak self] context in
                guard let self, !context.isCancelled else { return }
                isFullScreen = false
                if wasPlaying { model.player.play() }
            }
        }

        func playerViewControllerWillStartPictureInPicture(_ controller: AVPlayerViewController) { isInPictureInPicture = true }
        func playerViewControllerDidStopPictureInPicture(_ controller: AVPlayerViewController) { isInPictureInPicture = false }
        func playerViewController(_ controller: AVPlayerViewController, failedToStartPictureInPictureWithError error: any Error) { isInPictureInPicture = false }
    }
}
