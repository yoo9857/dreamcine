import AVFoundation

/// 뒤에서 도는 다운로드의 소식을 하나의 흐름으로 바꾼다. iOS 는 아무 스레드에서나 부른다.
final class DownloadRelay: NSObject, AVAssetDownloadDelegate, Sendable {
    enum Event: Sendable { case progress(String, Double), located(String, String), ended(String, isFailed: Bool) }

    let events: AsyncStream<Event>
    private let output: AsyncStream<Event>.Continuation

    override init() {
        (events, output) = AsyncStream.makeStream()
        super.init()
    }

    /// 돌려받은 관찰은 다운로드가 끝날 때까지 갖고 있어야 한다.
    func follow(_ task: AVAssetDownloadTask) -> NSKeyValueObservation {
        let id = task.taskDescription ?? ""
        return task.progress.observe(\.fractionCompleted) { [output] progress, _ in output.yield(.progress(id, progress.fractionCompleted)) }
    }

    func urlSession(_ session: URLSession, assetDownloadTask: AVAssetDownloadTask, willDownloadTo location: URL) {
        // 이때는 파일이 아직 없다. 자리만 적어 둔다.
        guard let id = assetDownloadTask.taskDescription, let path = DownloadedEpisode.path(of: location) else { return }
        output.yield(.located(id, path))
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: (any Error)?) {
        guard let id = task.taskDescription else { return }
        output.yield(.ended(id, isFailed: error != nil))
    }
}
