package kr.signpost.ilog

import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** 로그인하지 않은 사람이 보는 길을 운영 서버로 실제로 눌러 본다. 읽기만 하고, 개발용 앱이라 조회수도 보내지 않는다. */
@OptIn(ExperimentalTestApi::class)
@RunWith(AndroidJUnit4::class)
class GuestJourneyTest {
    @get:Rule
    val app = createAndroidComposeRule<MainActivity>()

    private fun await(matcher: SemanticsMatcher): SemanticsNodeInteraction {
        app.waitUntilAtLeastOneExists(matcher, PATIENCE_MS)
        return app.onAllNodes(matcher).onFirst()
    }

    private fun tap(text: String) = await(hasText(text) and hasClickAction()).performClick()

    private fun tab(name: String) = await(hasText(name) and SemanticsMatcher.keyIsDefined(SemanticsProperties.Selected)).performClick()

    /** 처음 켠 기기라면 첫 실행을 지난다. */
    private fun enter() {
        app.waitUntil(PATIENCE_MS) { app.onAllNodes(hasText("관람 연령을 골라 주세요") or hasText("모든 작품") or hasText("바로보기")).fetchSemanticsNodes().isNotEmpty() }
        if (app.onAllNodes(hasText("관람 연령을 골라 주세요")).fetchSemanticsNodes().isEmpty()) return
        await(hasText("만 19세 이상", substring = true) and hasClickAction()).performClick()
        tap("다음")
        tap("동의하지 않고 시작")
    }

    @Test
    fun 다섯_탭이_모두_열린다() {
        enter()
        tab("바로보기")
        await(hasText("작품, 시리즈, 크리에이터 검색"))
        tab("보너스")
        await(hasText("내 크레딧"))
        tab("프로필")
        await(hasText("로그인 또는 가입"))
        tab("홈")
        await(hasScrollAction())
    }

    @Test
    fun 작품을_찾아_본다() {
        enter()
        tab("바로보기")
        await(hasText("작품, 시리즈, 크리에이터 검색")).performClick()
        await(hasText("둘러보기"))
        await(hasSetTextAction() and hasContentDescription("검색어")).performTextInput("없는작품이름qzx")
        await(hasText("영상 결과가 없어요"))
    }

    /** 댓글을 보려고 작품 목록을 지나 내려가게 하면 안 된다. 영상 바로 아래로 올라오고, 뒤로 가면 창만 닫힌다. */
    @Test
    fun 댓글이_영상_아래로_바로_올라온다() {
        enter()
        tab("홈")
        await(hasText("재생") and hasClickAction()).performClick()
        await(hasText("댓글") and hasClickAction()).performClick()
        await(hasContentDescription("댓글 닫기")).assertIsDisplayed()
        app.runOnUiThread { app.activity.onBackPressedDispatcher.onBackPressed() }
        app.waitUntilDoesNotExist(hasContentDescription("댓글 닫기"), PATIENCE_MS)
        await(hasText("이어서 볼 만한 작품"))
        // 영상이 켜진 채 끝내면 검사 도구가 재생기를 다른 스레드에서 정리하다 실패한다.
        app.runOnUiThread { app.activity.onBackPressedDispatcher.onBackPressed() }
        app.waitUntilDoesNotExist(hasText("이어서 볼 만한 작품"), PATIENCE_MS)
    }

    private companion object {
        const val PATIENCE_MS = 20_000L
    }
}
