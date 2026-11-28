import { Fragment,type ReactNode } from "react";
import { parseRichText,type RichNode } from "@/lib/volei/rich-text";

export function NoticeRichText({ document,body }: { document?: unknown; body: string }) {
  const parsed = parseRichText(document);
  function render(node: RichNode,key: number): ReactNode {
    const children = node.content?.map(render);
    if (node.type === "text") {
      let result: ReactNode = node.text;
      for (const mark of node.marks ?? []) {
        if (mark.type === "bold") result = <strong>{result}</strong>;
        if (mark.type === "italic") result = <em>{result}</em>;
        if (mark.type === "underline") result = <u>{result}</u>;
        if (mark.type === "link") result = <a href={mark.attrs!.href} target="_blank" rel="noopener noreferrer">{result}</a>;
      }
      return <Fragment key={key}>{result}</Fragment>;
    }
    switch (node.type) {
      case "doc": return <Fragment key={key}>{children}</Fragment>;
      case "paragraph": return <p key={key}>{children?.length ? children : <br />}</p>;
      case "heading": return node.attrs?.level === 2 ? <h3 key={key}>{children}</h3> : <h4 key={key}>{children}</h4>;
      case "bulletList": return <ul key={key}>{children}</ul>;
      case "orderedList": return <ol key={key}>{children}</ol>;
      case "listItem": return <li key={key}>{children}</li>;
      case "blockquote": return <blockquote key={key}>{children}</blockquote>;
      case "hardBreak": return <br key={key} />;
      default: return null;
    }
  }
  return <div className="vn-rich">{parsed ? render(parsed,0) : <p className="vn-body">{body}</p>}</div>;
}
