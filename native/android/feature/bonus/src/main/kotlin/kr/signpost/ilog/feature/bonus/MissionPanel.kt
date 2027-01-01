package kr.signpost.ilog.feature.bonus

import androidx.annotation.DrawableRes
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import java.time.LocalDate
import kr.signpost.ilog.core.model.Mission
import kr.signpost.ilog.core.model.MissionKind
import kr.signpost.ilog.core.model.Rewards
import kr.signpost.ilog.designsystem.R as DesignR
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.AppTab
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.rememberCreditGate
import kr.signpost.ilog.shared.settings

/** 오늘 할 수 있는 보너스. 받을 것이 생긴 줄만 붉어지고, 나머지는 할 수 있는 곳으로 데려간다. */
@Composable
internal fun MissionPanel(rewards: Rewards, modifier: Modifier = Modifier) {
    val store = LocalStores.current.rewards
    val router = LocalRouter.current
    val haptic = LocalHapticFeedback.current
    val gate = rememberCreditGate()
    var isWatchingAd by remember { mutableStateOf(false) }
    // 돌려서 뽑는 놀이와 광고는 어린 이용자에게 권하지 않는다.
    val isYoung = settings().audience.mayBeUnderFourteen

    fun claim(kind: MissionKind) = gate {
        val points = store.claimMission(kind)
        if (points > 0) {
            haptic.performHapticFeedback(HapticFeedbackType.Confirm)
            // 광고성 정보에 동의했으면 언제 무엇에 동의했는지 바로 알려야 한다.
            val consent = if (kind == MissionKind.Notifications) "${LocalDate.now().run { "${monthValue}월 ${dayOfMonth}일" }} 보너스 알림 수신에 동의했어요. " else ""
            router.say("$consent$points 크레딧을 받았어요.")
        }
    }
    val askNotifications = rememberNotificationAsk { claim(MissionKind.Notifications) }
    val missions = rewards.missions.associateBy { it.kind }

    Panel(modifier) {
        PanelTitle("오늘의 보너스", Modifier.padding(start = 16.dp, top = 14.dp, bottom = 4.dp))
        missions[MissionKind.WatchToday]?.let { WatchRow(it, "${it.goal}분 보기", DesignR.drawable.art_watch, rewards, { claim(it.kind) }) { router.select(AppTab.Recommend) } }
        missions[MissionKind.HomeDrama]?.let { WatchRow(it, "홈에서 드라마·영화 ${it.goal}분", DesignR.drawable.art_tv, rewards, { claim(it.kind) }) { router.select(AppTab.Home) } }
        if (!isYoung) {
            val roulette = rewards.roulette
            MissionRow(
                DesignR.drawable.art_wheel,
                { Title("행운 룰렛", "최대 +${roulette.slots.maxOfOrNull { it.points } ?: 0}") },
                { Note("하루 한 번 무료로 돌려요") },
            ) { Pill(if (roulette.spunToday) "내일 다시" else "돌리기", enabled = !roulette.spunToday) { gate { router.open(Route.Roulette) } } }
        }
        val ads = rewards.ads
        if (!isYoung && ads != null && ads.isAvailable && store.showsAds && !rewards.vip.isActive) {
            MissionRow(DesignR.drawable.art_ad, { Title("광고 보기", "+${ads.points}") }, { Note("오늘 ${ads.watchedToday}/${ads.dailyMax}번") }) {
                Pill(if (ads.hasLeft) "보기" else "내일 다시", enabled = ads.hasLeft) { gate { isWatchingAd = true } }
            }
        }
        missions[MissionKind.Notifications]?.takeUnless { it.isClaimed }?.let { mission ->
            MissionRow(DesignR.drawable.art_bell, { Title("알림 켜기", "+${mission.points}") }, { Note("저녁에 출석을 알려 드려요. 광고성 정보예요.") }) { Pill("켜기", onClick = askNotifications) }
        }
        Box(Modifier.height(6.dp))
    }
    if (isWatchingAd) {
        PracticeAd { isFinished ->
            isWatchingAd = false
            if (isFinished) gate { router.say("광고를 보고 ${store.adFinished()} 크레딧을 받았어요.") }
        }
    }
}

@Composable
private fun WatchRow(mission: Mission, title: String, @DrawableRes art: Int, rewards: Rewards, onClaim: () -> Unit, onGo: () -> Unit) {
    MissionRow(art, { Title(title, "+${rewards.worth(mission.points)}") }, { Progress(mission) }) {
        when {
            mission.isClaimed -> Pill("받았어요", enabled = false) {}
            mission.isDone -> Pill("받기", isPrimary = true, onClick = onClaim)
            else -> Pill("보러 가기", onClick = onGo)
        }
    }
}

@Composable
private fun MissionRow(@DrawableRes art: Int, title: @Composable () -> Unit, note: @Composable () -> Unit, action: @Composable () -> Unit) {
    Row(Modifier.fillMaxWidth().heightIn(min = 64.dp).padding(start = 14.dp, end = 12.dp, top = 6.dp, bottom = 6.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        Image(painterResource(art), null, Modifier.size(40.dp))
        Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp)) {
            title()
            note()
        }
        action()
    }
}

@Composable
private fun Title(text: String, gain: String) {
    val line = buildAnnotatedString {
        append(text)
        withStyle(SpanStyle(Theme.brandBright)) { append("  $gain") }
    }
    Text(line, style = Type.subheadline.semibold.tabular, maxLines = 3)
}

@Composable
private fun Note(text: String) = Text(text, style = Type.caption.tabular, color = Theme.muted, maxLines = 3)

@Composable
private fun Progress(mission: Mission) {
    Row(horizontalArrangement = Arrangement.spacedBy(9.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.weight(1f).height(4.dp).background(Theme.veil(0.09f), CircleShape)) {
            Box(Modifier.fillMaxWidth(mission.progress.toFloat() / maxOf(1, mission.goal)).fillMaxHeight().background(Theme.brandBright, CircleShape))
        }
        Text("${mission.progress}/${mission.goal}분", Modifier.widthIn(min = 40.dp), style = Type.caption.tabular, color = Theme.muted, textAlign = TextAlign.End)
    }
}
