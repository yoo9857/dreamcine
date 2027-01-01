package kr.signpost.ilog.core.model

import kotlin.enums.EnumEntries
import kotlinx.serialization.KSerializer
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder

/** 서버와 주고받는 글자. 이름을 바꿔도 통신은 바뀌지 않는다. */
interface Wire {
    val wire: String
}

/**
 * 서버가 새 값을 추가해도 이미 배포된 앱이 깨지지 않게 하는 열거형.
 * 앱은 웹과 달리 사용자가 업데이트할 때까지 옛 버전으로 남는다.
 */
open class OpenEnumSerializer<T>(private val entries: EnumEntries<T>, private val fallback: T) : KSerializer<T> where T : Enum<T>, T : Wire {
    private val byWire = entries.associateBy { it.wire }

    override val descriptor = PrimitiveSerialDescriptor("ilog.${entries.first().declaringJavaClass.simpleName}", PrimitiveKind.STRING)

    override fun deserialize(decoder: Decoder): T = parse(decoder.decodeString())

    override fun serialize(encoder: Encoder, value: T) = encoder.encodeString(value.wire)

    fun parse(raw: String): T = byWire[raw] ?: fallback
}
