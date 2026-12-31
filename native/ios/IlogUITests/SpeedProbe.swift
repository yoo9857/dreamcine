import XCTest

/// 속도를 재는 길. 평소에는 건너뛴다. 재는 방법은 native/ios/README.md 의 "속도" 에 있다.
@MainActor
final class SpeedProbe: XCTestCase {
    func testProbe() throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["MEASURE_SPEED"] != nil, "MEASURE_SPEED 가 있을 때만 잰다")
        for _ in 0..<5 {
            let app = XCUIApplication()
            app.launchArguments = ["-ilog.onboarded", "YES", "-ilog.audience", "adult", "-ilog.recordsActivity", "YES"]
            app.launch()
            let play = app.buttons["hero-play"].firstMatch
            XCTAssertTrue(play.waitForExistence(timeout: 20))
            sleep(2)
            play.tap()
            XCTAssertTrue(app.buttons["more"].waitForExistence(timeout: 20))
            sleep(3)
            app.navigationBars.buttons.firstMatch.tap()
            sleep(1)
            app.buttons["추천"].firstMatch.tap()
            sleep(4)
            for _ in 0..<3 { app.swipeUp(); sleep(3) }
            app.terminate()
        }
    }
}
