package kr.signpost.ilog.core.model

import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.jsonPrimitive

/** 조회수는 BigInt 라 문자열로 온다. */
@JvmInline
@Serializable(BigCountSerializer::class)
value class BigCount(val value: Long)

internal object BigCountSerializer : KSerializer<BigCount> {
    override val descriptor = PrimitiveSerialDescriptor("ilog.BigCount", PrimitiveKind.STRING)

    override fun deserialize(decoder: Decoder): BigCount {
        val text = if (decoder is JsonDecoder) decoder.decodeJsonElement().jsonPrimitive.content else decoder.decodeString()
        return BigCount(text.toLongOrNull() ?: 0)
    }

    override fun serialize(encoder: Encoder, value: BigCount) = encoder.encodeString(value.value.toString())
}

@Serializable(AgeRating.Serializer::class)
enum class AgeRating(override val wire: String, val badge: String?) : Wire {
    /** 전체 관람가면 배지를 달지 않는다. */
    All("ALL", null),
    Twelve("A12", "12"),
    Fifteen("A15", "15"),
    Nineteen("A19", "19"),
    Unknown("", "연령 확인"),
    ;

    internal object Serializer : OpenEnumSerializer<AgeRating>(entries, Unknown)
}

@Serializable(WorkType.Serializer::class)
enum class WorkType(override val wire: String, val label: String) : Wire {
    Series("SERIES", "시리즈"),
    Film("FILM", "영화"),
    ShortForm("SHORT_FORM", "숏폼"),
    Commercial("COMMERCIAL", "광고"),
    MusicVideo("MUSIC_VIDEO", "뮤직비디오"),
    Other("OTHER", "영상"),
    ;

    internal object Serializer : OpenEnumSerializer<WorkType>(entries, Other)
}

@Serializable(EpisodeStatus.Serializer::class)
enum class EpisodeStatus(override val wire: String, val notice: String?) : Wire {
    /** 주인이 자기 비공개 영상을 열었을 때 화면에 알린다. */
    Draft("DRAFT", "아직 공개하지 않은 영상이에요. 나에게만 보여요."),
    Scheduled("SCHEDULED", "공개가 예약된 영상이에요. 나에게만 보여요."),
    Published("PUBLISHED", null),
    Hidden("HIDDEN", "숨긴 영상이에요. 나에게만 보여요."),
    Removed("REMOVED", "삭제된 영상이에요."),
    ;

    internal object Serializer : OpenEnumSerializer<EpisodeStatus>(entries, Published)
}

/** 활동으로 정해지는 회원 등급. 권한이 아니라 혜택을 가른다. */
@Serializable(MemberTier.Serializer::class)
enum class MemberTier(override val wire: String, val label: String) : Wire {
    Bronze("BRONZE", "브론즈"),
    Silver("SILVER", "실버"),
    Gold("GOLD", "골드"),
    Platinum("PLATINUM", "플래티넘"),
    Diamond("DIAMOND", "다이아몬드"),
    ;

    /** 브론즈는 배지가 없는 등급이다. 모두가 배지를 달면 배지가 뜻을 잃는다. (ISS-020) */
    val hasBadge get() = this != Bronze

    internal object Serializer : OpenEnumSerializer<MemberTier>(entries, Bronze)
}
