package kr.signpost.ilog.feature.bonus

import android.Manifest
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.edit
import androidx.core.net.toUri
import java.time.LocalDate
import java.time.ZonedDateTime
import kr.signpost.ilog.designsystem.R
import kr.signpost.ilog.navigation.LocalRouter

private const val CHANNEL = "bonus"
private const val HOUR = 20
private const val REMINDER = "자정 전에 받으면 연속 출석이 이어져요.\n수신 거부: 이 알림을 길게 눌러 끄기"

/** 다음에 알릴 때. 저녁 8시이고, 오늘 이미 받았거나 그 시각이 지났으면 내일이다. */
internal fun nextReminder(now: ZonedDateTime, claimedToday: Boolean): ZonedDateTime {
    val today = now.toLocalDate().atTime(HOUR, 0).atZone(now.zone)
    return if (claimedToday || !today.isAfter(now)) today.plusDays(1) else today
}

internal fun Context.canNotify(): Boolean {
    val isGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
    return isGranted && NotificationManagerCompat.from(this).areNotificationsEnabled()
}

/** 알림을 켰는지와 마지막으로 출석한 날. 휴대폰을 껐다 켰을 때 다시 맞추는 데 쓴다. */
private val Context.memory get() = getSharedPreferences("reminder", Context.MODE_PRIVATE)

internal fun Context.turnOnReminder() {
    memory.edit { putBoolean("isOn", true) }
    scheduleReminder()
}

/** 출석했으니 오늘은 더 알리지 않는다. */
internal fun Context.postponeReminder() {
    memory.edit { putString("claimedOn", LocalDate.now().toString()) }
    scheduleReminder()
}

/** 서버의 알림이 붙기 전까지 기기가 스스로 울린다. 정확한 시각이 아니어도 되므로 배터리를 아끼는 방식을 쓴다. */
private fun Context.scheduleReminder(claimedToday: Boolean = memory.getString("claimedOn", null) == LocalDate.now().toString()) {
    if (!memory.getBoolean("isOn", false) || !canNotify()) return
    val at = nextReminder(ZonedDateTime.now(), claimedToday).toInstant().toEpochMilli()
    val intent = PendingIntent.getBroadcast(this, 0, Intent(this, ReminderReceiver::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    getSystemService(AlarmManager::class.java).set(AlarmManager.RTC, at, intent)
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) return context.scheduleReminder()
        if (!context.canNotify()) return
        val manager = NotificationManagerCompat.from(context)
        manager.createNotificationChannel(NotificationChannelCompat.Builder(CHANNEL, NotificationManagerCompat.IMPORTANCE_DEFAULT).setName("보너스 알림").build())
        val open = Intent(Intent.ACTION_VIEW, "ilog://bonus".toUri()).setPackage(context.packageName)
        val notice = NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_gift_fill)
            // 보너스 소식은 광고성 정보라, 제목 앞의 표시와 거부하는 방법이 있어야 한다. (정보통신망법 제50조) iPhone 앱과 같다.
            .setContentTitle("(광고) 오늘 출석 크레딧이 남아 있어요")
            .setContentText(REMINDER)
            .setStyle(NotificationCompat.BigTextStyle().bigText(REMINDER))
            .setContentIntent(PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE))
            .setAutoCancel(true)
            .build()
        try {
            manager.notify(1, notice)
        } catch (_: SecurityException) {
            return // 확인한 직후에 알림이 꺼진 드문 경우다. 다음에 앱을 열면 다시 정한다.
        }
        context.scheduleReminder(claimedToday = true)
    }
}

/** 알림을 켜 달라고 묻는다. 한 번 거절했으면 다음에는 휴대폰의 알림 설정을 연다. */
@Composable
internal fun rememberNotificationAsk(onAllowed: () -> Unit): () -> Unit {
    val context = LocalContext.current
    val router = LocalRouter.current
    val allowed by rememberUpdatedState(onAllowed)
    var wasDenied by rememberSaveable { mutableStateOf(false) }
    val done = {
        context.turnOnReminder()
        allowed()
    }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { isGranted ->
        if (isGranted) {
            done()
        } else {
            wasDenied = true
            router.say("알림을 켜면 보너스를 받을 수 있어요.")
        }
    }
    return {
        when {
            context.canNotify() -> done()
            wasDenied || Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU -> context.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName))
            else -> launcher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }
}
