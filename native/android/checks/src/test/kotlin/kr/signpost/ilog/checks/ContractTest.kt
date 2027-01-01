package kr.signpost.ilog.checks

import java.io.File
import kr.signpost.ilog.core.model.AgeRating
import kr.signpost.ilog.core.model.CreditKind
import kr.signpost.ilog.core.model.EpisodeStatus
import kr.signpost.ilog.core.model.MemberTier
import kr.signpost.ilog.core.model.MissionKind
import kr.signpost.ilog.core.model.ReportReason
import kr.signpost.ilog.core.model.ReportTarget
import kr.signpost.ilog.core.model.StoreKind
import kr.signpost.ilog.core.model.WorkType
import kr.signpost.ilog.core.network.ErrorCode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** 서버(`packages/core`)와 앱이 같은 말을 쓰는지 본다. 서버가 바뀌면 앱보다 먼저 여기가 깨진다. */
class ContractTest {
    private val enums = Sources.ts("enums.ts")

    @Test
    fun `정해진 값이 서버와 같다`() {
        assertEquals(Sources.list(enums, "EpisodeStatus"), EpisodeStatus.entries.map { it.wire })
        assertEquals(Sources.list(enums, "MemberTier"), MemberTier.entries.map { it.wire })
        assertEquals(Sources.list(enums, "AgeRating"), (AgeRating.entries - AgeRating.Unknown).map { it.wire })
        assertEquals(Sources.list(enums, "WorkType").toSet(), WorkType.entries.map { it.wire }.toSet())
        assertEquals(Sources.list(enums, "PointEntryKind"), (CreditKind.entries - CreditKind.Unknown).map { it.wire })
        assertEquals(Sources.list(enums, "MissionKind"), (MissionKind.entries - MissionKind.Unknown).map { it.wire })
        assertEquals(Sources.list(enums, "StoreKind"), (StoreKind.entries - StoreKind.Unknown).map { it.wire })
        assertEquals(Sources.list(enums, "ReportReason"), ReportReason.entries.map { it.wire })
        assertTrue(Sources.list(enums, "ReportTarget").containsAll(ReportTarget.Kind.entries.map { it.wire }))
    }

    @Test
    fun `오류 코드가 서버와 같다`() {
        val server = Sources.list(Sources.ts("errors/codes.ts"), "ERROR_CODES").toSet()
        // 모르는 코드를 담는 빈 이름은 서버에 없는 것이 맞다.
        val app = ErrorCode.entries.map { it.wire }.filter { it.isNotEmpty() }.toSet()
        assertEquals("서버에만 있음", emptySet<String>(), server - app)
        assertEquals("앱에만 있음", emptySet<String>(), app - server)
    }

    @Test
    fun `등급의 점수와 혜택이 서버와 같다`() {
        val app = File(Sources.android, "feature/bonus/src/main/kotlin/kr/signpost/ilog/feature/bonus/TierPolicy.kt").readText()
        val rules = Sources.ts("rules/member-tier.ts")
        val weights = Regex("""(\w+): \{ weight: (\d+), cap: ([\d_]+)""").findAll(rules).associate { it.groupValues[1] to "${it.groupValues[2]}, ${it.groupValues[3]}" }
        assertEquals(7, weights.size)
        weights.forEach { (key, weight) -> assertTrue("$key $weight", "\"$key\", $weight," in app) }
        val floors = Regex("""\{ tier: '(\w+)', minPoints: ([\d_]+) \}""").findAll(rules).associate { it.groupValues[1] to it.groupValues[2] }
        assertEquals(5, floors.size)
        floors.forEach { (tier, points) -> assertTrue("$tier $points", "MemberTier.${name(tier)} -> $points\n" in app) }
        val limit = Regex("""SERIES_PER_USER: (\d+)""").find(Sources.ts("limits.ts"))?.groupValues?.get(1).orEmpty()
        val shares = Regex("""([A-Z]+): \{\s+dailyBytesShare: [\d.]+,\s+hourlyCount: (\d+),\s+durationShare: [\d.]+,\s+seriesMax: ([\w.]+),""").findAll(Sources.ts("rules/entitlements.ts")).toList()
        assertEquals(5, shares.size)
        shares.forEach { match ->
            val (tier, uploads, series) = match.destructured
            val line = "MemberTier.${name(tier)} -> $uploads to ${if (series.startsWith("LIMITS")) limit else series}\n"
            assertTrue(line, line in app)
        }
    }

    @Test
    fun `체험판의 크레딧 규칙이 서버와 같다`() {
        val demo = File(Sources.android, "app/src/debug/kotlin/kr/signpost/ilog/RewardsDemo.kt").readText()
        val rules = Sources.ts("rules/rewards.ts")
        fun number(name: String) = Regex("""$name: (\d+)""").find(rules)?.groupValues?.get(1) ?: error("$name 을 찾지 못함")
        assertTrue("const val EPISODE_COST = ${number("EPISODE_COST")}\n" in demo)
        assertTrue("const val FREE_MAX_QUALITY = ${number("FREE_MAX_QUALITY")}\n" in demo)
        assertTrue("const val AD_POINTS = ${number("AD_POINTS")}\n" in demo)
        assertTrue("const val AD_DAILY_MAX = ${number("AD_DAILY_MAX")}\n" in demo)
        val product = Regex("""productId: '([\w.]+)'""").find(rules.substringAfter("PLAY_VIP"))?.groupValues?.get(1)
        assertTrue("const val PRODUCT = \"$product\"\n" in File(Sources.android, "core/billing/src/main/kotlin/kr/signpost/ilog/core/billing/PlayShop.kt").readText())
        val report = Regex("""WATCH_REPORT_MAX_SEC = (\d+)""").find(rules)?.groupValues?.get(1)
        assertTrue("const val MOST = $report\n" in File(Sources.android, "core/data/src/main/kotlin/kr/signpost/ilog/core/data/WatchReports.kt").readText())
        val days = Regex("""ATTENDANCE_POINTS: \[([\d, ]+)]""").find(rules)?.groupValues?.get(1).orEmpty()
        assertTrue(days, days.isNotEmpty() && "listOf($days)" in demo)
        val slots = Regex("""\{ points: (\d+), percent: (\d+) \}""").findAll(rules).joinToString(", ") { "${it.groupValues[1]} to ${it.groupValues[2]}" }
        assertTrue(slots, slots.isNotEmpty() && "listOf($slots)" in demo)
    }

    /** "DIAMOND" → "Diamond" */
    private fun name(tier: String) = tier.first() + tier.drop(1).lowercase()
}
