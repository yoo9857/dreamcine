package kr.signpost.ilog.feature.bonus

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.SheetValue
import androidx.compose.material3.Text
import androidx.compose.material3.rememberBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.toJavaInstant
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.model.StoreKind
import kr.signpost.ilog.core.model.VipStatus
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.PrimaryButton
import kr.signpost.ilog.designsystem.R as DesignR
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.VipMark
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.rememberSubscriptionManager

private val back = Brush.horizontalGradient(listOf(Theme.vip.copy(alpha = 0.22f), Theme.vip.copy(alpha = 0.06f)))

/** VIP 를 쓰는 동안 지갑 아래에 붙는 금빛 띠. */
@Composable
internal fun VipBand(onOpen: () -> Unit) {
    Row(
        Modifier.pressable(onClick = onOpen).fillMaxWidth().background(back).heightIn(min = 52.dp).padding(start = 16.dp, end = 14.dp),
        Arrangement.spacedBy(10.dp),
        Alignment.CenterVertically,
    ) {
        VipMark(height = 26.dp)
        Text("모든 작품을 마음껏 볼 수 있어요", Modifier.weight(1f), style = Type.footnote.semibold)
        GlyphIcon(Glyph.ChevronRight, size = 14.dp, tint = Theme.vip)
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun VipSheet(vip: VipStatus, onDismiss: () -> Unit) {
    val stores = LocalStores.current
    val isUnconfirmed by stores.vip.isUnconfirmed.collectAsStateWithLifecycle()
    val sheet = rememberBottomSheetState(SheetValue.Hidden, setOf(SheetValue.Hidden, SheetValue.Expanded))
    ModalBottomSheet(onDismiss, sheetState = sheet, shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp), containerColor = Theme.elevated, dragHandle = null) {
        Column(Modifier.verticalScroll(rememberScrollState())) {
            Box {
                Image(painterResource(DesignR.drawable.art_vip), null, Modifier.fillMaxWidth().aspectRatio(1.85f), contentScale = ContentScale.Crop)
                Box(Modifier.matchParentSize().background(Theme.fade(0.45f to Color.Transparent, 1f to Theme.elevated)))
                Column(Modifier.align(Alignment.BottomStart).padding(horizontal = Theme.gutter), Arrangement.spacedBy(8.dp)) {
                    VipMark(height = 34.dp)
                    Text(if (vip.isActive) "모든 작품을 마음껏 보고 있어요" else "크레딧 없이 모두 보기", Modifier.semantics { heading() }, style = Type.title2.bold)
                }
            }
            Column(Modifier.navigationBarsPadding().padding(horizontal = Theme.gutter).padding(top = 18.dp, bottom = 16.dp), Arrangement.spacedBy(16.dp)) {
                Line(Glyph.Play, "모든 작품을 끝까지", "크레딧과 무료 편수를 쓰지 않고 드라마와 영화를 마음껏 봐요.")
                Line(Glyph.Megaphone, "광고 없이", "작품 앞뒤와 보너스 화면에서 광고를 만나지 않아요.")
                Line(Glyph.Verified, "VIP 배지", "프로필과 댓글의 이름 옆에 붙어요.")
                when {
                    stores.rewards.isDemo -> {
                        // 아직 만들지 않은 혜택은 돈을 받는 화면에 적지 않는다.
                        Line(Glyph.Download, "다운로드 (준비 중)", "휴대폰에 받아 두고 인터넷 없이도 봐요.")
                        PracticeSwitch(vip, onDismiss)
                    }
                    vip.isActive -> Subscribed(vip)
                    isUnconfirmed -> Confirming()
                    else -> Plans(onDismiss)
                }
            }
        }
    }
}

@Composable
private fun PracticeSwitch(vip: VipStatus, onDismiss: () -> Unit) {
    val store = LocalStores.current.rewards
    val scope = rememberCoroutineScope()
    PrimaryButton(if (vip.isActive) "연습용 VIP 끄기" else "연습용 VIP 켜기", {
        scope.launch { store.setVip(!vip.isActive) }
        onDismiss()
    }, Modifier.fillMaxWidth())
    Text("체험판이라 결제되지 않아요. 가격과 결제는 Google Play를 연결하면 여기에 나와요.", style = Type.caption, color = Theme.muted)
}

/** 언제까지인지, 돈이 또 나가는지를 먼저 말한다. */
@Composable
private fun Subscribed(vip: VipStatus) {
    val manage = rememberSubscriptionManager(vip.store)
    val day = vip.expiresAt?.let { dates.format(it.toJavaInstant().atZone(ZoneId.systemDefault())) }
    if (day != null) Text(if (vip.willRenew) "다음 결제일은 $day 이에요." else "해지했어요. $day 까지 그대로 볼 수 있어요.", style = Type.subheadline, color = Theme.secondary)
    PrimaryButton(if (vip.store == StoreKind.AppStore) "App Store에서 관리" else "Google Play에서 관리", manage, Modifier.fillMaxWidth())
}

private val dates = DateTimeFormatter.ofPattern("M월 d일", Locale.KOREAN)
