package kr.signpost.ilog.designsystem

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.network.ApiError

/** 곧 올 내용의 자리. 크기를 미리 잡아 두어 내용이 와도 화면이 밀리지 않는다. */
@Composable
fun Skeleton(modifier: Modifier = Modifier, radius: Dp = Theme.Radius.small) {
    val pulse = rememberInfiniteTransition(label = "skeleton")
    val alpha by pulse.animateFloat(0.5f, 1f, infiniteRepeatable(tween(900), RepeatMode.Reverse), label = "alpha")
    Box(modifier.drawBehind { drawRoundRect(Theme.overlay, cornerRadius = CornerRadius(radius.toPx()), alpha = alpha) })
}

/** 뼈대 여러 개를 화면 낭독기에는 한마디로 알린다. */
fun Modifier.loadingLabel() = clearAndSetSemantics { contentDescription = "불러오는 중" }

@Composable
fun RowSkeleton(count: Int, modifier: Modifier = Modifier, leadingWidth: Dp = 128.dp, leadingHeight: Dp = 72.dp, radius: Dp = Theme.Radius.small) {
    Column(modifier.loadingLabel(), Arrangement.spacedBy(18.dp)) {
        repeat(count) {
            Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Skeleton(Modifier.size(leadingWidth, leadingHeight), radius)
                Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                    Skeleton(Modifier.size(150.dp, 15.dp))
                    Skeleton(Modifier.size(100.dp, 12.dp))
                }
            }
        }
    }
}

@Composable
fun Spinner(modifier: Modifier = Modifier, size: Dp = 34.dp, color: Color = Color.White) {
    CircularProgressIndicator(modifier.size(size).semantics { contentDescription = "불러오는 중" }, color, 3.dp)
}

/** 무엇이 잘못됐는지와 다음에 할 일을 함께 보여 준다. 연결이 돌아오면 [PagedContent] 와 화면들이 스스로 다시 시도한다. */
@Composable
fun FailureView(error: ApiError, onRetry: () -> Unit, modifier: Modifier = Modifier) {
    val isOffline = error is ApiError.Offline
    PromptView(
        glyph = if (isOffline) Glyph.NoSignal else Glyph.Warning,
        title = if (isOffline) "연결이 끊겼어요" else "불러오지 못했어요",
        message = error.userMessage,
        modifier = modifier,
        action = "다시 시도",
        onAction = onRetry,
    )
}

@Composable
fun PromptView(glyph: Glyph, title: String, message: String, modifier: Modifier = Modifier, action: String? = null, onAction: () -> Unit = {}) {
    Column(modifier.fillMaxWidth().padding(horizontal = 32.dp, vertical = 40.dp), Arrangement.spacedBy(10.dp), Alignment.CenterHorizontally) {
        Box(Modifier.padding(bottom = 6.dp).size(76.dp).background(Theme.brand.copy(alpha = 0.16f), CircleShape), Alignment.Center) {
            GlyphIcon(glyph, size = 32.dp, tint = Theme.brandBright)
        }
        Text(title, Modifier.semantics { heading() }, style = Type.title3, textAlign = TextAlign.Center)
        Text(message, style = Type.subheadline, color = Theme.secondary, textAlign = TextAlign.Center)
        if (action != null) Chip(action, onAction, Modifier.padding(top = 8.dp), isSelected = true)
    }
}

/** 목록 끝에 붙는 이어 받기 상태. */
@Composable
fun MoreRow(isLoading: Boolean, error: ApiError?, onRetry: () -> Unit, modifier: Modifier = Modifier) {
    when {
        isLoading -> Box(modifier.fillMaxWidth().height(64.dp), Alignment.Center) { Spinner(size = 26.dp, color = Theme.muted) }
        error != null -> Column(modifier.fillMaxWidth().padding(20.dp), Arrangement.spacedBy(10.dp), Alignment.CenterHorizontally) {
            Text(error.userMessage, style = Type.footnote, color = Theme.muted, textAlign = TextAlign.Center)
            Chip("다시 시도", onRetry)
        }
    }
}
