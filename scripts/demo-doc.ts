export type Block = [kind: "h" | "p" | "li", text: string];

/** A Tiptap document and its plain text, the way lib/content/doc-text.ts measures it (blocks joined by \n). */
export function doc(blocks: Block[]) {
  const content: unknown[] = [];
  let list: { type: string; content: unknown[] } | null = null;
  for (const [kind, text] of blocks) {
    const inline = text ? [{ type: "text", text }] : [];
    if (kind === "li") {
      if (!list) content.push((list = { type: "bulletList", content: [] }));
      list.content.push({ type: "listItem", content: [{ type: "paragraph", content: inline }] });
      continue;
    }
    list = null;
    content.push(kind === "h" ? { type: "heading", attrs: { level: 3 }, content: inline } : { type: "paragraph", content: inline });
  }
  return { body: { type: "doc", content }, body_text: blocks.map(([, text]) => text).join("\n") };
}
