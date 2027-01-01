package kr.signpost.ilog.navigation

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.runtime.staticCompositionLocalOf
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kr.signpost.ilog.core.network.ApiError

sealed interface Sheet {
    data object SignIn : Sheet

    data class Comments(val episodeId: String) : Sheet
}

/** 화면 아래에 잠깐 뜨는 알림. 같은 글이 다시 와도 새 알림이다. */
class Notice(val text: String, val isError: Boolean)

/** 지금 어디에 있는지에 대한 유일한 답. 탭마다 자기 길을 기억한다. */
@Stable
class Router private constructor(tab: AppTab, paths: Map<AppTab, List<Route>>) {
    constructor() : this(AppTab.Home, emptyMap())

    var tab by mutableStateOf(tab)
        private set
    var sheet by mutableStateOf<Sheet?>(null)
    var notice by mutableStateOf<Notice?>(null)
        private set

    private val stacks: Map<AppTab, SnapshotStateList<Route>> =
        AppTab.entries.associateWith { mutableStateListOf<Route>().apply { addAll(paths[it] ?: listOf(it.root)) } }

    fun stack(tab: AppTab): SnapshotStateList<Route> = stacks.getValue(tab)

    val current: Route get() = stack(tab).last()
    val isAtRoot get() = stack(tab).size == 1

    /** 이미 보고 있는 탭을 다시 누르면 그 탭의 첫 화면으로 돌아간다. */
    fun select(next: AppTab) {
        if (next == tab) popToRoot() else tab = next
    }

    /** 두 번 빠르게 눌러도 같은 화면이 두 번 쌓이지 않는다. 탭의 첫 화면이면 그 탭으로 옮긴다. */
    fun open(route: Route) {
        val root = AppTab.entries.firstOrNull { it.root == route }
        if (root != null) tab = root else if (current != route) stack(tab).add(route)
    }

    /** 첫 화면에서 뒤로 가면 홈으로, 홈에서는 앱 밖으로 나간다. 안드로이드의 뒤로 가기 약속이다. */
    fun back() {
        if (!isAtRoot) stack(tab).removeAt(stack(tab).lastIndex) else tab = AppTab.Home
    }

    fun popToRoot() = stack(tab).run { removeRange(1, size) }

    fun say(text: String, isError: Boolean = false) {
        notice = Notice(text, isError)
    }

    fun say(error: ApiError) = say(error.userMessage, isError = true)

    fun dismiss(shown: Notice) {
        if (notice === shown) notice = null
    }

    @Serializable
    private data class Saved(val tab: AppTab, val paths: Map<AppTab, List<Route>>)

    companion object {
        /** 앱이 뒤에서 정리되어도 보던 자리를 되찾는다. 판이 바뀌어 읽지 못하면 처음부터 시작한다. */
        val Saver = Saver<Router, String>(
            save = { router -> Json.encodeToString(Saved(router.tab, router.stacks.mapValues { it.value.toList() })) },
            restore = { text -> runCatching { Json.decodeFromString<Saved>(text) }.map { Router(it.tab, it.paths) }.getOrDefault(Router()) },
        )
    }
}

val LocalRouter = staticCompositionLocalOf<Router> { error("Router 가 없음") }
