package kr.signpost.ilog.feature.watch

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.AppTab
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.hasWallet

/** 이어 보면 무엇을 얼마나 쓰는지 미리 알린다. 이미 연 작품과, 제도가 꺼져 모두 무료일 때는 아무것도 놓지 않는다. */
@Composable
internal fun CreditLine(engine: PlayerEngine, modifier: Modifier = Modifier) {
    val router = LocalRouter.current
    val store = LocalStores.current.rewards
    val player by engine.state.collectAsStateWithLifecycle()
    val state by store.state.collectAsStateWithLifecycle()
    val opened by store.opened.collectAsStateWithLifecycle()
    val access = player.playback?.access ?: return
    val rewards = state.rewards ?: return
    if (access.isOpen || engine.ref.id in opened) return
    val cost = when {
        !hasWallet() -> "이어 보려면 로그인이 필요해요"
        rewards.freeEpisodesLeft > 0 -> "이어 보면 무료 1편을 써요 (${rewards.freeEpisodesLeft}편 남음)"
        else -> "이어 보면 ${rewards.episodeCost} 크레딧을 써요 (내 크레딧 ${rewards.balance})"
    }
    Row(modifier.pressable(label = "보너스 열기") { router.select(AppTab.Bonus) }.padding(vertical = 5.dp), Arrangement.spacedBy(6.dp), Alignment.CenterVertically) {
        GlyphIcon(Glyph.Credit, size = 15.dp, tint = Theme.brand, filled = true, mark = Color.White)
        Text("앞부분 ${access.previewSec ?: 0}초 미리보기 · $cost", style = Type.caption.tabular, color = Theme.secondary)
    }
}
