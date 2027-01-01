package kr.signpost.ilog.feature.profile

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.model.Me
import kr.signpost.ilog.designsystem.Avatar
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.AppTab
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.UserName

/** 로그인한 사람의 자리. 채널, 크레딧, 계정으로 가는 세 길을 둔다. */
@Composable
internal fun MemberCard(me: Me, modifier: Modifier = Modifier) {
    val router = LocalRouter.current
    val wallet by LocalStores.current.rewards.state.collectAsStateWithLifecycle()
    val rewards = wallet.rewards
    val self = me.asPublic(isVip = rewards?.vip?.isActive == true)
    Column(modifier.clip(RoundedCornerShape(Theme.Radius.large)).background(Theme.veil(0.06f))) {
        Row(Modifier.pressable(label = "내 채널") { router.open(Route.Creator(self)) }.fillMaxWidth().padding(18.dp), Arrangement.spacedBy(15.dp), Alignment.CenterVertically) {
            Avatar(me.avatarUrl, me.displayName, 60.dp)
            Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp)) {
                UserName(self, style = Type.title3)
                Text("@${me.handle}", style = Type.footnote, color = Theme.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            GlyphIcon(Glyph.ChevronRight, size = 16.dp, tint = Theme.muted)
        }
        if (rewards != null) Line(Glyph.Credit, "내 크레딧", "%,d".format(rewards.balance)) { router.select(AppTab.Bonus) }
        Line(Glyph.Person, "계정", me.email) { router.open(Route.Account) }
    }
}

@Composable
private fun Line(glyph: Glyph, title: String, value: String, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().pressable(onClick = onClick).heightIn(min = 52.dp).padding(horizontal = 18.dp, vertical = 8.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
        GlyphIcon(glyph, size = 20.dp, tint = Theme.brandBright)
        Text(title, style = Type.subheadline.semibold)
        Text(value, Modifier.weight(1f), style = Type.footnote.tabular, color = Theme.muted, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.End)
        GlyphIcon(Glyph.ChevronRight, size = 16.dp, tint = Theme.muted)
    }
}
