package kr.signpost.ilog.designsystem

import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp

/** iPhone 앱과 같은 크기 단계. 글꼴을 바꾸는 곳도 여기 한 줄이다. */
object Type {
    private val family: FontFamily = FontFamily.Default

    private fun style(size: Int, line: Int, weight: FontWeight, tracking: TextUnit = 0.em) = TextStyle(
        fontFamily = family,
        fontSize = size.sp,
        lineHeight = line.sp,
        fontWeight = weight,
        letterSpacing = tracking,
        // 한글은 낱말 단위로 줄을 바꿔야 읽기 쉽다. 기기 언어가 한국어가 아니어도 그렇게 되도록 글의 언어를 밝힌다.
        lineBreak = LineBreak.Heading,
        localeList = LocaleList("ko"),
        platformStyle = PlatformTextStyle(includeFontPadding = false),
        lineHeightStyle = LineHeightStyle(LineHeightStyle.Alignment.Center, LineHeightStyle.Trim.None),
    )

    /** 화면에서 가장 먼저 읽혀야 하는 수 하나에만 쓴다. */
    val display = style(42, 48, FontWeight.ExtraBold, (-0.025).em)
    val largeTitle = style(32, 39, FontWeight.ExtraBold, (-0.02).em)
    val title = style(27, 34, FontWeight.Bold, (-0.015).em)
    val title2 = style(22, 28, FontWeight.Bold, (-0.01).em)
    val title3 = style(20, 26, FontWeight.Bold, (-0.01).em)
    val headline = style(17, 23, FontWeight.SemiBold, (-0.005).em)
    val body = style(16, 23, FontWeight.Normal)
    val subheadline = style(15, 21, FontWeight.Normal)
    val footnote = style(13, 18, FontWeight.Normal)
    val caption = style(12, 16, FontWeight.Normal)
    val caption2 = style(11, 14, FontWeight.Normal)
}

val TextStyle.medium get() = copy(fontWeight = FontWeight.Medium)
val TextStyle.semibold get() = copy(fontWeight = FontWeight.SemiBold)
val TextStyle.bold get() = copy(fontWeight = FontWeight.Bold)
val TextStyle.heavy get() = copy(fontWeight = FontWeight.ExtraBold)

/** 시간과 수가 바뀔 때 글자가 좌우로 흔들리지 않는다. */
val TextStyle.tabular get() = copy(fontFeatureSettings = "tnum")
