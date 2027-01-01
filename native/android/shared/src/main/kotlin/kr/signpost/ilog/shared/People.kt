package kr.signpost.ilog.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.data.Like
import kr.signpost.ilog.core.model.MemberTier
import kr.signpost.ilog.core.model.PublicUser
import kr.signpost.ilog.designsystem.CheckedGlyph
import kr.signpost.ilog.designsystem.Chip
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.VipMark
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold

/** 이름 옆의 인증과 등급은 어디서나 같은 규칙으로 그린다. 인증은 신원, 등급은 활동이다. */
@Composable
fun UserName(user: PublicUser, modifier: Modifier = Modifier, style: TextStyle = Type.headline) {
    Row(modifier, Arrangement.spacedBy(5.dp), Alignment.CenterVertically) {
        Text(user.displayName, Modifier.weight(1f, fill = false), style = style, maxLines = 1, overflow = TextOverflow.Ellipsis)
        if (user.isVerified == true) CheckedGlyph(Glyph.Verified, 15.dp, Theme.brandBright, description = "인증됨")
        if (user.isVip == true) VipMark()
        user.tier?.takeIf { it.hasBadge }?.let { Badge(it.label, it.color) }
    }
}

@Composable
private fun Badge(text: String, color: Color) {
    Text(text, Modifier.background(color.copy(alpha = 0.16f), CircleShape).padding(horizontal = 7.dp, vertical = 2.dp), style = Type.caption2.bold, color = color)
}

/** 등급의 색. 배지와 보너스 화면이 함께 쓴다. */
val MemberTier.color
    get() = when (this) {
        MemberTier.Bronze -> Theme.muted
        MemberTier.Silver -> Color(0xFFC8C8D4)
        MemberTier.Gold -> Color(0xFFE8B93F)
        MemberTier.Platinum -> Color(0xFF7FD4E8)
        MemberTier.Diamond -> Color(0xFFA78BFA)
    }

/** [isCompact] 는 글 사이에 놓이는 작은 모양이다. 보이는 크기와 상관없이 닿는 자리는 48dp 다. */
@Composable
fun FollowButton(handle: String, modifier: Modifier = Modifier, isCompact: Boolean = false) {
    if (signedInHandle() == handle) return
    val isOn = engagement(handle) { it.isFollowing(handle) }
    val onFollow = rememberFollow(handle)
    val label = if (isOn) "팔로잉" else "팔로우"
    if (!isCompact) return Chip(label, onFollow, modifier, isSelected = !isOn)
    Box(modifier.semantics { selected = isOn }.pressable(onClick = onFollow).heightIn(min = 48.dp), Alignment.Center) {
        Text(
            label,
            Modifier.background(if (isOn) Theme.veil(0.12f) else Theme.text, CircleShape).padding(horizontal = 14.dp, vertical = 6.dp),
            style = Type.footnote.semibold,
            color = if (isOn) Theme.text else Theme.background,
        )
    }
}

@Composable
fun rememberFollow(handle: String): () -> Unit {
    val gate = rememberMemberGate()
    val store = LocalStores.current.engagement
    val haptic = LocalHapticFeedback.current
    return {
        gate {
            haptic.performHapticFeedback(HapticFeedbackType.Confirm)
            store.toggleFollow(handle)
        }
    }
}

/** 좋아요 누르기. 누른 순간 화면이 먼저 바뀐다. */
@Composable
fun rememberLikeToggle(episodeId: String): (Like) -> Unit {
    val gate = rememberMemberGate()
    val store = LocalStores.current.engagement
    val haptic = LocalHapticFeedback.current
    return { like ->
        gate {
            haptic.performHapticFeedback(if (like.isOn) HapticFeedbackType.ToggleOff else HapticFeedbackType.ToggleOn)
            store.toggleLike(episodeId, like)
        }
    }
}
