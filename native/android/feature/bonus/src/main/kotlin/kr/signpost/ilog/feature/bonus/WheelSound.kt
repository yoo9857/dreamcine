package kr.signpost.ilog.feature.bonus

import android.content.Context
import android.media.AudioAttributes
import android.media.SoundPool
import android.os.SystemClock
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback

/** 룰렛의 소리와 떨림. 화면 효과음으로 내므로 휴대폰이 무음이면 울리지 않고, 듣던 음악도 끊지 않는다. */
internal class WheelFeel(context: Context, private val haptic: HapticFeedback) : AutoCloseable {
    private val pool = SoundPool.Builder().setMaxStreams(4).setAudioAttributes(
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(),
    ).build()
    private val tick = pool.load(context, R.raw.wheel_tick, 1)
    private val win = pool.load(context, R.raw.wheel_win, 1)
    private val bigWin = pool.load(context, R.raw.wheel_big_win, 1)
    private var last = 0L

    /** 빠르게 돌 때 떨림이 뭉개지지 않게 사이를 둔다. */
    fun pin() {
        val now = SystemClock.uptimeMillis()
        if (now - last < 45) return
        last = now
        haptic.performHapticFeedback(HapticFeedbackType.SegmentTick)
        play(tick, 0.5f)
    }

    fun won(isBig: Boolean) {
        haptic.performHapticFeedback(if (isBig) HapticFeedbackType.LongPress else HapticFeedbackType.Confirm)
        play(if (isBig) bigWin else win, 0.8f)
    }

    private fun play(sound: Int, volume: Float) {
        pool.play(sound, volume, volume, 1, 0, 1f)
    }

    override fun close() = pool.release()
}

@Composable
internal fun rememberWheelFeel(): WheelFeel {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    val feel = remember(context, haptic) { WheelFeel(context, haptic) }
    DisposableEffect(feel) { onDispose(feel::close) }
    return feel
}
