package kr.signpost.ilog.feature.bonus

import kr.signpost.ilog.core.model.MemberTier
import kr.signpost.ilog.designsystem.Glyph

/** 활동 점수의 규칙. 정본은 `packages/core/src/rules/member-tier.ts` 이고, `:checks` 가 둘이 같은지 지킨다. */
object TierPolicy {
    /** [cap] 은 점수로 쳐 주는 가장 많은 수다. 한 가지만으로 맨 위 등급에 오르지 못하게 한다. */
    enum class Activity(val key: String, val weight: Int, val cap: Int, val title: String, val unit: String, val glyph: Glyph) {
        WatchHours("watchHours", 5, 10_000, "작품 보기", "1시간", Glyph.Play),
        Comments("commentsPosted", 1, 10_000, "댓글 남기기", "1개", Glyph.Comment),
        Likes("likesGiven", 1, 10_000, "좋아요 누르기", "1개", Glyph.Heart),
        Days("accountAgeDays", 2, 3_650, "함께한 날", "하루", Glyph.Clock),
        Episodes("episodesPublished", 40, 1_000, "작품 공개하기", "1편", Glyph.Film),
        Followers("followerCount", 1, 50_000, "팔로워", "1명", Glyph.People),
        Views("viewsPerHundred", 1, 60_000, "내 작품 조회", "100회", Glyph.Chart),
        ;

        val mostPoints get() = weight * cap
    }

    fun minimumPoints(tier: MemberTier) = when (tier) {
        MemberTier.Bronze -> 0
        MemberTier.Silver -> 500
        MemberTier.Gold -> 5_000
        MemberTier.Platinum -> 25_000
        MemberTier.Diamond -> 100_000
    }

    /** 크리에이터가 받는 몫: 1시간에 올릴 수 있는 편 수와 가질 수 있는 시리즈 수. 정본은 `rules/entitlements.ts` 다. */
    fun allowance(tier: MemberTier) = when (tier) {
        MemberTier.Bronze -> 2 to 5
        MemberTier.Silver -> 3 to 20
        MemberTier.Gold -> 5 to 60
        MemberTier.Platinum -> 8 to 120
        MemberTier.Diamond -> 12 to 200
    }
}
