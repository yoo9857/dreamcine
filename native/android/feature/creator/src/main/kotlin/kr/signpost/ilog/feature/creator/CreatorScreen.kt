package kr.signpost.ilog.feature.creator

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import dev.chrisbanes.haze.HazeState
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.CatalogRepository
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.data.Links
import kr.signpost.ilog.core.model.PublicUser
import kr.signpost.ilog.core.model.SearchKind
import kr.signpost.ilog.core.model.SearchResult
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoints
import kr.signpost.ilog.designsystem.Avatar
import kr.signpost.ilog.designsystem.Chip
import kr.signpost.ilog.designsystem.FloatingBarScreen
import kr.signpost.ilog.designsystem.GlassButton
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.PromptView
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.ambient
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Sheet
import kr.signpost.ilog.shared.FollowButton
import kr.signpost.ilog.shared.MenuOption
import kr.signpost.ilog.shared.SafetyMenu
import kr.signpost.ilog.shared.UserName
import kr.signpost.ilog.shared.rememberShare
import kr.signpost.ilog.shared.rememberWebOpener
import kr.signpost.ilog.shared.signedInHandle
import kr.signpost.ilog.shared.wide

@HiltViewModel(assistedFactory = CreatorViewModel.Factory::class)
class CreatorViewModel @AssistedInject constructor(@Assisted private val handle: String, catalog: CatalogRepository, private val api: Api) :
    WorksViewModel(catalog.worksOf(handle)) {
    private val count = MutableStateFlow<Int?>(null)
    val followers: StateFlow<Int?> = count.asStateFlow()

    init {
        viewModelScope.launch { countFollowers() }
    }

    /** 채널 API 가 없어 검색 결과에서 얻는다. 곁들이는 숫자라 받지 못하면 비워 둔다. */
    private suspend fun countFollowers() {
        try {
            val users = api.send(Endpoints.search(handle, SearchKind.User)).items.filterIsInstance<SearchResult.UserHit>()
            count.value = users.firstOrNull { it.handle == handle }?.followerCount
        } catch (_: ApiError) {
            return
        }
    }

    @AssistedFactory
    interface Factory {
        fun create(handle: String): CreatorViewModel
    }
}

@Composable
fun CreatorScreen(user: PublicUser) {
    val model = hiltViewModel<CreatorViewModel, CreatorViewModel.Factory>(key = "creator-${user.handle}") { it.create(user.handle) }
    val router = LocalRouter.current
    FloatingBarScreen(router::back, Modifier.ambient(user.avatarUrl), actions = { ChannelMenu(user, it) }) {
        WorkGrid(
            model,
            "creator",
            empty = { PromptView(Glyph.Film, "공개한 작품이 없어요", "새 작품이 올라오면 여기에 보여요.") },
        ) {
            wide("header") { Header(user, model) }
            wide("title") { Text("작품", Modifier.semantics { heading() }, style = Type.title3) }
        }
    }
}

@Composable
private fun Header(user: PublicUser, model: CreatorViewModel) {
    val router = LocalRouter.current
    // 메시지는 아직 웹에서만 주고받는다.
    val openWeb = rememberWebOpener()
    val isMember = signedInHandle() != null
    val works by model.works.state.collectAsStateWithLifecycle()
    val followers by model.followers.collectAsStateWithLifecycle()
    Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(14.dp), Alignment.CenterHorizontally) {
        Avatar(user.avatarUrl, user.displayName, 112.dp, Modifier.border(1.dp, Theme.veil(0.2f), CircleShape))
        Column(verticalArrangement = Arrangement.spacedBy(6.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            // 채널로 들어온 길에 따라 등급이 빠져 있을 수 있어, 작품에 실린 최신 정보를 우선한다.
            UserName(works.items.firstOrNull()?.creator ?: user, Modifier.semantics { heading() }, Type.title)
            Text(listOfNotNull("@${user.handle}", followers?.let { "팔로워 ${Format.count(it)}명" }).joinToString(" · "), style = Type.subheadline, color = Theme.secondary)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            FollowButton(user.handle)
            if (signedInHandle() != user.handle) Chip("메시지", { if (isMember) openWeb(Links.channel(user.handle)) else router.sheet = Sheet.SignIn }, glyph = Glyph.Mail)
        }
    }
}

@Composable
private fun ChannelMenu(user: PublicUser, haze: HazeState) {
    val share = rememberShare()
    val openWeb = rememberWebOpener()
    val link = Links.channel(user.handle)
    var isOpen by remember { mutableStateOf(false) }
    Box {
        GlassButton(Glyph.More, "더보기", haze, { isOpen = true })
        SafetyMenu(isOpen, { isOpen = false }, null, user) {
            MenuOption(Glyph.Share, "공유", {
                isOpen = false
                share(user.displayName, link)
            })
            MenuOption(Glyph.OpenOut, "웹에서 채널 보기", {
                isOpen = false
                openWeb(link)
            })
        }
    }
}
