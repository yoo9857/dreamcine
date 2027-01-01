package kr.signpost.ilog.core.model

import kotlinx.serialization.Serializable

/** 취향 설문의 장르. 서버에는 장르 항목이 없어, 크리에이터가 붙인 태그를 묶어 장르로 본다. */
@Serializable
enum class Genre(val label: String, val tags: List<String>) {
    Action("액션", listOf("action", "액션")),
    Fantasy("판타지", listOf("fantasy", "판타지")),
    Sf("SF", listOf("sf", "sci-fi", "공상과학")),
    Thriller("스릴러", listOf("thriller", "스릴러", "느와르")),
    Horror("호러", listOf("horror", "호러", "공포")),
    Romance("로맨스", listOf("romance", "로맨스", "멜로")),
    Drama("드라마", listOf("drama", "드라마")),
    Adventure("모험", listOf("adventure", "모험", "어드벤처")),
    Mystery("미스터리", listOf("mystery", "미스터리", "추리")),
    Healing("힐링", listOf("healing", "힐링", "일상")),
    Music("음악", listOf("music", "음악", "뮤직비디오")),
    Experimental("실험 영상", listOf("experimental", "실험", "아트")),
}

/** 설문에서 고른 것. 건너뛰면 빈 값이다. */
@Serializable
data class TasteProfile(val genres: Set<Genre> = emptySet(), val formats: Set<WorkType> = emptySet())

/**
 * 이 기기에서 볼 사람의 나이대. 첫 실행 때 고르고, 이보다 높은 등급의 작품은 목록에 나오지 않는다.
 * 19세 이상 작품은 이것만으로 열리지 않는다. 서버가 로그인과 생년월일을 따로 확인한다.
 */
@Serializable
enum class Audience(val ageLabel: String, val ratingLabel: String, val mark: String) {
    Child("만 12세 미만", "전체 관람가 작품만", "전체"),
    Twelve("만 12~14세", "12세 이상 작품까지", "12"),
    Fifteen("만 15~18세", "15세 이상 작품까지", "15"),
    Adult("만 19세 이상", "모든 등급의 작품", "19"),
    ;

    /** 만 14세 미만일 수 있는 나이대에는 광고성 알림과 활동 기록을 권하지 않는다. */
    val mayBeUnderFourteen get() = this == Child || this == Twelve

    fun allows(rating: AgeRating) = when (rating) {
        AgeRating.All -> true
        AgeRating.Twelve -> this >= Twelve
        AgeRating.Fifteen -> this >= Fifteen
        // 모르는 등급은 가장 높은 등급으로 다룬다.
        AgeRating.Nineteen, AgeRating.Unknown -> this == Adult
    }
}
