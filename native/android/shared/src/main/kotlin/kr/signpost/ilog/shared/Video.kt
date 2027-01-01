package kr.signpost.ilog.shared

import androidx.annotation.OptIn
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.keepScreenOn
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.media3.common.util.UnstableApi
import androidx.media3.ui.compose.ContentFrame
import androidx.media3.ui.compose.SURFACE_TYPE_SURFACE_VIEW
import androidx.media3.ui.compose.SURFACE_TYPE_TEXTURE_VIEW
import kr.signpost.ilog.core.network.Endpoints
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.core.player.PlayerPhase
import kr.signpost.ilog.designsystem.Chip
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphButton
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Sheet

/**
 * 조작부가 없는 영상 면. 첫 장면이 준비된 뒤에 나타나므로 그림에서 영상으로 자연스럽게 바뀐다.
 * [moves] 는 목록이나 넘기는 화면처럼 영상 면이 함께 움직이는 곳이다. 그때는 모서리를 둥글게 자를 수 있는 방식을 쓴다.
 */
@OptIn(UnstableApi::class)
@Composable
fun VideoSurface(engine: PlayerEngine, modifier: Modifier = Modifier, fills: Boolean = false, moves: Boolean = true) {
    val state by engine.state.collectAsStateWithLifecycle()
    val alpha by animateFloatAsState(if (state.hasFrame) 1f else 0f, tween(FADE_MS), label = "frame")
    ContentFrame(
        engine.player,
        // 소리 없는 미리보기를 뺀 모든 재생은 보는 동안 화면이 꺼지지 않게 한다.
        modifier.clipToBounds().then(if (state.isPlaying && !engine.isPreview) Modifier.keepScreenOn() else Modifier).graphicsLayer { this.alpha = if (moves) alpha else 1f },
        if (moves) SURFACE_TYPE_TEXTURE_VIEW else SURFACE_TYPE_SURFACE_VIEW,
        if (fills) ContentScale.Crop else ContentScale.Fit,
        shutter = {},
    )
}

private const val FADE_MS = 250

/** 재생을 가로막는 것(연령 확인, 실패, 열지 않은 회차)을 영상 자리에서 풀어 준다. [onBack] 을 주면 가려진 조작부 대신 뒤로 가는 단추를 놓는다. */
@Composable
fun PlayerGate(engine: PlayerEngine, modifier: Modifier = Modifier, opensFreely: Boolean = false, onBack: (() -> Unit)? = null) {
    val state by engine.state.collectAsStateWithLifecycle()
    if (state.isLocked) LockPanel(engine, opensFreely, modifier)
    if (onBack != null && (state.isLocked || state.phase is PlayerPhase.Failed || state.phase == PlayerPhase.NeedsAgeConfirmation)) {
        Box(modifier.fillMaxSize().zIndex(1f)) { GlyphButton(Glyph.ChevronLeft, "뒤로", onBack, size = 24.dp, tint = Color.White) }
    }
    val router = LocalRouter.current
    when (val phase = state.phase) {
        PlayerPhase.Idle, PlayerPhase.Loading, PlayerPhase.Ready -> Unit
        // 서버는 로그인한 사람의 생년월일로 확인한다. 비회원이 할 수 있는 일은 로그인이다.
        PlayerPhase.NeedsAgeConfirmation -> if (signedInHandle() == null) {
            Barrier(Glyph.Shield, "연령 확인이 필요한 영상이에요.\n로그인하고 생년월일을 확인하면 볼 수 있어요.", modifier, "로그인") { router.sheet = Sheet.SignIn }
        } else {
            val gate = rememberMemberGate()
            val api = LocalStores.current.api
            Barrier(Glyph.Shield, "나이에 따라 볼 수 없는 영상이에요.\n볼 수 있는 나이인지 확인할게요.", modifier, "확인하고 보기") {
                gate {
                    api.send(Endpoints.confirmAge(engine.ref.id))
                    engine.retry()
                }
            }
        }
        is PlayerPhase.Failed -> Barrier(Glyph.Warning, phase.message, modifier, "다시 시도".takeIf { phase.canRetry }, engine::retry)
    }
}

/** 영상 대신 놓이는 안내. */
@Composable
fun Barrier(glyph: Glyph, text: String, modifier: Modifier = Modifier, action: String? = null, onAction: () -> Unit = {}) {
    Column(modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.78f)).padding(16.dp), Arrangement.spacedBy(12.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) {
        GlyphIcon(glyph, size = 28.dp, tint = Theme.secondary)
        Text(text, style = Type.subheadline, textAlign = TextAlign.Center)
        if (action != null) Box { Chip(action, onAction) }
    }
}
