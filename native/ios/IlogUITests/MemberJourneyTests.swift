import XCTest

/// 로그인한 사람만 가는 길. 가짜 서버를 쓰므로 운영 데이터는 바뀌지 않는다.
@MainActor
final class MemberJourneyTests: XCTestCase {
    private var app: XCUIApplication!
    private var server: MockServer!

    override func setUp() async throws {
        continueAfterFailure = false
        server = try MockServer(handler: MemberWorld.respond)
        app = XCUIApplication()
        app.launchArguments = ["-ilog.onboarded", "YES", "-ilog.audience", "adult", "-ilog.recordsActivity", "YES"]
        app.launchEnvironment["ILOG_ORIGIN"] = try await server.start()
        app.launch()
        app.signInAsTester()
    }

    override func tearDown() async throws { server.stop() }

    private func shot(_ name: String) {
        sleep(1)
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func expect(_ text: String) {
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS %@", text)).firstMatch.waitForExistence(timeout: 15), text)
    }

    /// 로그인 직후에는 iOS 의 암호 저장 창이 첫 탭을 가로챌 수 있어 골라질 때까지 누른다.
    private func tab(_ name: String) {
        let button = app.tabBars.buttons[name].firstMatch
        // 화면이 넘어가는 중에는 탭 막대가 잠깐 없다.
        XCTAssertTrue(button.waitForExistence(timeout: 10), name)
        for _ in 0..<4 {
            // 취향 설문이 뜨면 탭 막대가 숨는다. 이미 옮겨 갔다는 뜻이다.
            guard button.exists, !button.isSelected else { return }
            button.tap()
            sleep(1)
        }
    }

    private func menu(_ title: String) {
        let item = app.buttons.containing(NSPredicate(format: "label BEGINSWITH %@", title)).firstMatch
        XCTAssertTrue(item.waitForExistence(timeout: 10), title)
        // 탭 막대에 가려진 항목은 눌러도 탭 막대가 눌린다.
        for _ in 0..<3 where item.frame.maxY > app.frame.height - 110 { app.swipeUp() }
        item.tap()
    }

    private func back() { app.navigationBars.buttons.firstMatch.tap() }

    func testInboxAndMessages() throws {
        tab("프로필")
        app.buttons["profile-inbox"].tap()
        expect("새 작품을 올렸어요")
        shot("20-notifications")
        app.buttons.containing(NSPredicate(format: "label BEGINSWITH '메시지'")).firstMatch.tap()
        let kim = app.buttons.containing(NSPredicate(format: "label CONTAINS '김감독'")).firstMatch
        XCTAssertTrue(kim.waitForExistence(timeout: 10))
        kim.tap()
        expect("작품 정말 잘 봤어요!")
        shot("21-conversation")
        let field = app.textFields.firstMatch.exists ? app.textFields.firstMatch : app.textViews.firstMatch
        field.tap()
        field.typeText("hello")
        app.buttons["보내기"].tap()
        expect("새 메시지")
    }

    func testProfileSettingsAndStudio() throws {
        tab("프로필")
        expect("짧은 영화를 좋아해요.")
        expect("128")
        shot("22-profile")
        app.buttons["프로필 수정"].tap()
        shot("23-edit")
        app.buttons["취소"].tap()
        app.buttons["profile-settings"].tap()
        expect("메시지 받는 범위")
        shot("24-settings")
        app.buttons.containing(NSPredicate(format: "label BEGINSWITH '알림'")).firstMatch.tap()
        XCTAssertTrue(app.switches["topic-popular"].waitForExistence(timeout: 10))
        shot("24-alerts")
        back()
        app.buttons.containing(NSPredicate(format: "label BEGINSWITH '관람 연령'")).firstMatch.tap()
        XCTAssertTrue(app.buttons["audience-adult"].waitForExistence(timeout: 10))
        shot("24-viewing")
        back()
        back()
        menu("스튜디오")
        XCTAssertTrue(app.webViews.staticTexts["웹 스튜디오"].waitForExistence(timeout: 20))
        shot("25-studio")
    }

    func testPickAnotherEpisodeInRecommend() throws {
        tab("추천")
        if app.buttons["taste-skip"].waitForExistence(timeout: 3) { app.buttons["taste-skip"].tap() }
        let bar = app.buttons["episode-bar"].firstMatch
        XCTAssertTrue(bar.waitForExistence(timeout: 20))
        sleep(2)
        shot("50-episode-bar")
        bar.tap()
        XCTAssertTrue(app.buttons["episode-3"].waitForExistence(timeout: 10))
        shot("51-episode-picker")
        // 지금 보고 있는 회차가 아닌 것을 고른다.
        let target = app.buttons["episode-1"].isSelected ? 2 : 1
        app.buttons["episode-\(target)"].tap()
        let chosen = NSPredicate(format: "value BEGINSWITH %@", "\(target)화")
        XCTAssertTrue(app.buttons.matching(identifier: "episode-bar").matching(chosen).firstMatch.waitForExistence(timeout: 10))
        sleep(2)
        shot("52-episode-changed")
    }

    func testBonusShowsMyPoints() throws {
        tab("보너스")
        expect("테스터님의 가입 보너스")
        shot("29-bonus")
        app.buttons["my-tier"].tap()
        XCTAssertTrue(app.webViews.staticTexts["내 등급 화면"].waitForExistence(timeout: 20))
    }

    func testWatchCommentAndLikedShelf() throws {
        app.buttons["hero-play"].firstMatch.tap()
        XCTAssertTrue(app.buttons["more"].waitForExistence(timeout: 20))
        expect("이어서 재생해요")
        shot("26-watch")
        let field = app.textFields["comment-field"].exists ? app.textFields["comment-field"] : app.textViews["comment-field"]
        field.tap()
        field.typeText("nice")
        app.buttons["댓글 등록"].tap()
        for _ in 0..<4 where !app.staticTexts["새 댓글이에요"].exists { app.swipeUp() }
        expect("새 댓글이에요")
        shot("27-comments")
        back()
        tab("프로필")
        menu("보관함")
        app.buttons["좋아요"].firstMatch.tap()
        XCTAssertTrue(app.buttons["card-e1"].waitForExistence(timeout: 15))
        shot("28-liked")
    }
}
