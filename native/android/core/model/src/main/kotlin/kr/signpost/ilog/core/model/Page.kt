package kr.signpost.ilog.core.model

import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.nullable
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.descriptors.buildClassSerialDescriptor
import kotlinx.serialization.descriptors.element
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/**
 * 커서 페이지. 항목 하나가 깨졌다고 목록 전체를 비우지 않는다.
 * 다만 전부 깨졌다면 계약이 어긋난 것이므로 빈 목록으로 속이지 않고 실패시킨다.
 */
@Serializable(PageSerializer::class)
data class Page<T>(val items: List<T>, val nextCursor: String? = null, val dropped: Int = 0)

class PageSerializer<T>(private val item: KSerializer<T>) : KSerializer<Page<T>> {
    override val descriptor = buildClassSerialDescriptor("ilog.Page", item.descriptor) {
        element("items", ListSerializer(item).descriptor)
        element<String?>("nextCursor")
    }

    override fun deserialize(decoder: Decoder): Page<T> {
        val input = decoder as? JsonDecoder ?: throw SerializationException("JSON 이 아님")
        val body = input.decodeJsonElement().jsonObject
        val raw = body["items"] as? JsonArray ?: throw SerializationException("items 없음")
        val attempts = raw.map { element -> runCatching { input.json.decodeFromJsonElement(item, element) } }
        val items = attempts.mapNotNull { it.getOrNull() }
        if (items.isEmpty()) attempts.firstOrNull()?.exceptionOrNull()?.let { throw it }
        return Page(items, body["nextCursor"]?.jsonPrimitive?.contentOrNull, attempts.size - items.size)
    }

    override fun serialize(encoder: Encoder, value: Page<T>) {
        val output = encoder.beginStructure(descriptor)
        output.encodeSerializableElement(descriptor, 0, ListSerializer(item), value.items)
        output.encodeSerializableElement(descriptor, 1, String.serializer().nullable, value.nextCursor)
        output.endStructure(descriptor)
    }
}
