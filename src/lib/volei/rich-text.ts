export type RichMark = { type: "bold" | "italic" | "underline" | "link"; attrs?: { href: string } };
export type RichNode = { type: string; text?: string; attrs?: { level: number }; marks?: RichMark[]; content?: RichNode[] };

export function safeNoticeLink(value: string): boolean {
  if (value.length > 2000 || /[\s\\\u0000-\u001f\u007f]/.test(value)) return false;
  if (/^\/volei(?:\/|\?|#|$)/.test(value)) return /^\/volei(?:\/|$)/.test(new URL(value,"https://internal.invalid").pathname);
  try { const url = new URL(value); return url.protocol === "https:" && !!url.hostname && !url.username && !url.password; } catch { return false; }
}

/** A bounded document schema shared by authoring, server validation and rendering. No HTML is stored or trusted. */
export function parseRichText(value: unknown): RichNode | null {
  if (!value || typeof value !== "object") return null;
  try { if (JSON.stringify(value).length > 50000) return null; } catch { return null; }
  let count = 0; let length = 0;
  function node(input: unknown,depth: number,parent: string): RichNode | null {
    if (++count > 500 || depth > 10 || !input || typeof input !== "object") return null;
    const raw = input as Record<string,unknown>;
    const type = String(raw.type);
    const allowed: Record<string,string[]> = {
      root: ["doc"],doc: ["paragraph","heading","bulletList","orderedList","blockquote"],
      paragraph: ["text","hardBreak"],heading: ["text","hardBreak"],
      bulletList: ["listItem"],orderedList: ["listItem"],listItem: ["paragraph","bulletList","orderedList"],
      blockquote: ["paragraph","heading","bulletList","orderedList"],
    };
    if (!allowed[parent]?.includes(type)) return null;
    if (type === "text") {
      if (typeof raw.text !== "string" || !raw.text.length || (length += raw.text.length) > 4000) return null;
      const result: RichNode = { type,text: raw.text };
      if (raw.marks !== undefined) {
        if (!Array.isArray(raw.marks) || raw.marks.length > 4) return null;
        const marks: RichMark[] = [];
        for (const item of raw.marks) {
          if (!item || typeof item !== "object" || !["bold","italic","underline","link"].includes(item.type)) return null;
          if (marks.some(mark => mark.type === item.type)) return null;
          if (item.type === "link") {
            if (typeof item.attrs?.href !== "string" || !safeNoticeLink(item.attrs.href)) return null;
            marks.push({ type: "link",attrs: { href: item.attrs.href } });
          } else marks.push({ type: item.type });
        }
        result.marks = marks;
      }
      return result;
    }
    if (type === "hardBreak") return { type };
    const result: RichNode = { type };
    if (type === "heading") {
      const level = (raw.attrs as { level?: unknown } | undefined)?.level;
      if (level !== 2 && level !== 3) return null;
      result.attrs = { level };
    }
    if (raw.content !== undefined && !Array.isArray(raw.content)) return null;
    result.content = [];
    for (const child of (raw.content ?? []) as unknown[]) {
      const parsed = node(child,depth+1,type); if (!parsed) return null; result.content.push(parsed);
    }
    return result;
  }
  try { return node(value,0,"root"); } catch { return null; }
}

export function richTextPlain(node: RichNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  const children = (node.content ?? []).map(richTextPlain);
  return children.join(["paragraph","heading"].includes(node.type) ? "" : "\n").trim();
}

export function plainRichText(text: string): RichNode {
  return { type: "doc",content: text.split("\n").map(line => ({ type: "paragraph",content: line ? [{ type: "text",text: line }] : [] })) };
}
