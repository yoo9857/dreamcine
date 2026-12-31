import Foundation
import os

/// 사용자가 실제로 기다린 시간을 남긴다. Console 에서 category "speed" 로 볼 수 있다.
enum Speed {
    private static let logger = Logger(subsystem: "kr.signpost.ilog", category: "speed")

    static func report(_ what: StaticString, since start: ContinuousClock.Instant) {
        logger.notice("\(what, privacy: .public) \(milliseconds(ContinuousClock.now - start), privacy: .public)ms")
    }

    /// 아이콘을 누른 때부터. 프로세스가 만들어진 시각을 커널에 묻는다.
    static func reportSinceLaunch(_ what: StaticString) {
        var info = kinfo_proc()
        var size = MemoryLayout<kinfo_proc>.stride
        var name = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
        guard sysctl(&name, UInt32(name.count), &info, &size, nil, 0) == 0 else { return }
        let start = info.kp_proc.p_starttime
        let seconds = Date.now.timeIntervalSince1970 - (Double(start.tv_sec) + Double(start.tv_usec) / 1_000_000)
        logger.notice("\(what, privacy: .public) \(Int(seconds * 1000), privacy: .public)ms")
    }

    private static func milliseconds(_ duration: Duration) -> Int { Int(duration / .milliseconds(1)) }
}
