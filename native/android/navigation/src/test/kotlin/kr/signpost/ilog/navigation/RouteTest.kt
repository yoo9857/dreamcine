package kr.signpost.ilog.navigation

import androidx.compose.runtime.saveable.SaverScope
import kr.signpost.ilog.core.model.EpisodeRef
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class RouteTest {
    @Test
    fun `앱과 웹의 주소를 화면으로 바꾼다`() {
        assertEquals(Route.Watch(EpisodeRef("e1")), Route.parse("ilog://watch/e1"))
        assertEquals(Route.Watch(EpisodeRef("e1")), Route.parse("https://dreamfixo.com/watch/e1"))
        assertEquals(Route.Watch(EpisodeRef("e1")), Route.parse("https://www.dreamfixo.com/watch/e1"))
        assertEquals(Route.Series("s1"), Route.parse("https://dreamfixo.com/series/s1/"))
        assertEquals(Route.Tag("로맨스"), Route.parse("https://dreamfixo.com/tags/%EB%A1%9C%EB%A7%A8%EC%8A%A4"))
    }

    @Test
    fun `모르는 주소는 무시한다`() {
        val strange = listOf("https://evil.example/watch/e1", "https://dreamfixo.com/admin/x", "https://dreamfixo.com/watch", "ilog://watch/a/b", "javascript:alert(1)", "http://dreamfixo.com/watch/e1", "::", "")
        strange.forEach { assertNull(it, Route.parse(it)) }
    }
}

class RouterTest {
    private val router = Router()

    @Test
    fun `두 번 눌러도 한 번만 열린다`() {
        router.open(Route.Search)
        router.open(Route.Search)
        assertEquals(listOf(Route.Home, Route.Search), router.stack(AppTab.Home).toList())
    }

    @Test
    fun `탭마다 자기 길을 지키고, 다시 누르면 처음으로 간다`() {
        router.open(Route.Search)
        router.select(AppTab.Profile)
        router.open(Route.ViewingSettings)
        router.select(AppTab.Home)
        assertEquals(Route.Search, router.current)
        router.select(AppTab.Home)
        assertEquals(Route.Home, router.current)
        assertEquals(2, router.stack(AppTab.Profile).size)
    }

    @Test
    fun `첫 화면에서 뒤로 가면 홈이다`() {
        router.select(AppTab.Bonus)
        router.back()
        assertEquals(AppTab.Home, router.tab)
    }

    @Test
    fun `앱이 정리됐다 돌아와도 보던 자리다`() {
        router.select(AppTab.QuickWatch)
        router.open(Route.Watch(EpisodeRef("e1", "제목")))
        val saved = with(Router.Saver) { SaverScope { true }.save(router) }
        val restored = Router.Saver.restore(checkNotNull(saved))
        assertEquals(AppTab.QuickWatch, restored?.tab)
        assertEquals(Route.Watch(EpisodeRef("e1", "제목")), restored?.current)
        assertEquals(Route.Home, Router.Saver.restore("망가진 글")?.current)
    }
}
