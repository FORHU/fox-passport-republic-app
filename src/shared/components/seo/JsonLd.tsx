/**
 * Structured data as a JSON string that is safe inside a `<script>` tag.
 * Names and descriptions come from creators, and `JSON.stringify` leaves `<`
 * as is, so a description holding `</script><script>…` would end the tag and
 * run as page script. Every `<` becomes `<`, which JSON parsers read back
 * as `<` (the escape the Next.js JSON-LD guide recommends).
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** Renders one JSON-LD block. The only place that writes raw script HTML. */
export default function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
