package kr.signpost.ilog.feature.watch

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.delay
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.model.Episode
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.PrimaryButton
import kr.signpost.ilog.designsystem.RemoteImage
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.shared.Barrier
import kr.signpost.ilog.shared.Captions
import kr.signpost.ilog.shared.FullScreenVideo
import kr.signpost.ilog.shared.PlayerControls
import kr.signpost.ilog.shared.PlayerGate
import kr.signpost.ilog.shared.VideoSurface

/** 영상 자리에 놓이는 것: 그림, 영상, 조작부, 이어보기와 다음 화 안내. 작은 창([isInWindow])에서는 영상만 남긴다. */
@Composable
internal fun PlayerStage(engine: PlayerEngine, thumbUrl: String?, watch: WatchState, isInWindow: Boolean) {
    val state by engine.state.collectAsStateWithLifecycle()
    var isFull by remember { mutableStateOf(false) }
    Box(Modifier.fillMaxSize()) {
        if (!state.hasFrame) {
            RemoteImage(thumbUrl, Modifier.fillMaxSize())
            Box(Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.35f)))
        }
        if (!isFull) VideoSurface(engine, Modifier.fillMaxSize())
        Captions(engine, Modifier.align(Alignment.BottomCenter).padding(bottom = 14.dp), if (isInWindow) Type.caption else Type.subheadline.semibold)
        if (!isInWindow) {
            PlayerControls(engine, isFull = false, { isFull = true }, onBack = LocalRouter.current::back)
            PlayerGate(engine, opensFreely = true, onBack = LocalRouter.current::back)
            // 끝나면 조작부가 함께 떠 있으므로 그 위로 비켜 놓는다.
            PlaybackNotice(engine, watch, Modifier.align(Alignment.BottomCenter).padding(12.dp).padding(bottom = if (state.hasEnded) 40.dp else 0.dp))
        }
    }
    LaunchedEffect(isInWindow) { if (isInWindow) isFull = false }
    if (isFull) FullScreenVideo(engine) { isFull = false }
}

private sealed interface Notice {
    data class Next(val episode: Episode) : Notice

    data class Resumed(val seconds: Int) : Notice
}

/** 끝나기 10초 전부터 다음 화를 권한다. (08_UIUX_SPEC §5) */
private const val NEXT_BEFORE_MS = 10_000L
private const val SHORTEST_FOR_NEXT_MS = 20_000L

@Composable
private fun PlaybackNotice(engine: PlayerEngine, watch: WatchState, modifier: Modifier) {
    val state by engine.state.collectAsStateWithLifecycle()
    // 위치는 1초에 네 번 바뀌지만, 화면은 안내가 바뀔 때만 다시 그린다.
    val position = engine.position.collectAsStateWithLifecycle()
    val notice by remember(engine, watch.next) {
        derivedStateOf {
            val total = state.durationMs
            val isEnding = state.hasEnded || (total > SHORTEST_FOR_NEXT_MS && total - position.value < NEXT_BEFORE_MS)
            val next = watch.next
            when {
                next != null && state.isReady && isEnding -> Notice.Next(next)
                else -> state.resumedFrom?.let { Notice.Resumed(it) }
            }
        }
    }
    LaunchedEffect(state.resumedFrom) {
        if (state.resumedFrom == null) return@LaunchedEffect
        delay(5.seconds)
        engine.dismissResumeNotice()
    }
    val router = LocalRouter.current
    AnimatedContent(notice, modifier, { fadeIn() + slideInVertically { it / 2 } togetherWith fadeOut() + slideOutVertically { it / 2 } }, label = "notice") { shown ->
        when (shown) {
            null -> Unit
            is Notice.Next -> PrimaryButton(
                "다음 화: ${shown.episode.title}",
                { router.open(Route.Watch(EpisodeRef(shown.episode.id, shown.episode.title, shown.episode.thumbUrl, creator = watch.creator))) },
                glyph = Glyph.Next,
            )
            is Notice.Resumed -> Row(Modifier.background(Color.Black.copy(alpha = 0.8f), CircleShape).padding(horizontal = 18.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                Text("${Format.duration(shown.seconds)}부터 이어서 재생해요", style = Type.subheadline, color = Color.White)
                Text("처음부터", Modifier.pressable(onClick = engine::startOver).padding(vertical = 14.dp), style = Type.subheadline.bold, color = Theme.brandBright)
            }
        }
    }
}

/** 고른 관람 연령보다 높은 등급의 작품을 가린다. */
@Composable
internal fun AudienceBarrier() {
    val router = LocalRouter.current
    Barrier(Glyph.Lock, "고른 관람 연령보다 높은 등급의 작품이에요.", action = "관람 연령 보기") { router.open(Route.ViewingSettings) }
}
