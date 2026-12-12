// The brief is stored as plain text and turned into a few safe building blocks here:
// headings, paragraphs, bullet lists, numbered lists, bold, italic and links. No HTML is
// ever stored or rendered from it, so a brief can't inject markup or scripts into the
// student's page. The marks are the familiar ones: ## Heading, **bold**, *italic*.

/** Flags are only present when true. */
export type Inline = { text: string; href?: string; bold?: true; italic?: true };
/** A paragraph keeps its single line breaks: each line is one entry. */
export type Block =
  | { type: "heading"; content: Inline[] }
  | { type: "paragraph"; lines: Inline[][] }
  | { type: "bullets" | "numbered"; items: Inline[][] };

export const MAX_INSTRUCTIONS_LENGTH = 20_000;

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*\d{1,3}[.)]\s+(.*)$/;
const HEADING = /^\s*#{1,3}\s+(.*\S)\s*$/;
// **bold** or *italic*: the text inside can't start or end with a space, so "2 * 3 * 4"
// and a lone "*" stay as typed. Bold may contain italic; italic can't contain a "*".
const EMPHASIS = /\*\*(?=\S)(.+?)(?<=\S)\*\*|\*([^\s*](?:[^*]*[^\s*])?)\*/g;
// Only web links. A link can't end in punctuation that usually belongs to the sentence.
const URL = /\bhttps?:\/\/[^\s<>"]+[^\s<>".,;:!?)'\]]/g;

export function parseBrief(text: string): Block[] {
  const blocks: Block[] = [];
  // Widened by hand: TypeScript doesn't see the loop reassign it.
  let current = null as Block | null;

  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    if (line.trim() === "") {
      current = null;
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ type: "heading", content: inline(heading[1]) });
      current = null;
      continue;
    }
    const bullet = BULLET.exec(line);
    const numbered = bullet ? null : NUMBERED.exec(line);
    const type = bullet ? "bullets" : numbered ? "numbered" : "paragraph";
    const content = inline((bullet ?? numbered)?.[1] ?? line.trim());

    if (current?.type !== type) {
      current = type === "paragraph" ? { type, lines: [] } : { type, items: [] };
      blocks.push(current);
    }
    if (current.type === "paragraph") current.lines.push(content);
    else current.items.push(content);
  }
  return blocks;
}

/** Bold and italic first, then links inside each piece. Unmatched marks stay as typed. */
export function inline(text: string, style: Omit<Inline, "text" | "href"> = {}): Inline[] {
  const parts: Inline[] = [];
  let last = 0;
  for (const match of text.matchAll(EMPHASIS)) {
    if (match.index > last) parts.push(...linkify(text.slice(last, match.index), style));
    const bold = match[1];
    parts.push(
      ...(bold !== undefined
        ? inline(bold, { ...style, bold: true })
        : linkify(match[0].slice(1, -1), { ...style, italic: true })),
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(...linkify(text.slice(last), style));
  return parts;
}

export function linkify(text: string, style: Omit<Inline, "text" | "href"> = {}): Inline[] {
  const parts: Inline[] = [];
  let last = 0;
  for (const match of text.matchAll(URL)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index), ...style });
    parts.push({ text: match[0], href: match[0], ...style });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), ...style });
  return parts;
}

export type Format = "bold" | "italic" | "heading" | "bullets" | "numbered";

/**
 * What a toolbar button does to the text box: wrap the selection in **…** or *…*
 * (a placeholder word if nothing is selected, left selected to type over), or start each
 * selected line with "## ", "- " or "1. ", "2. "… Returns the new text and selection.
 */
export function applyFormat(
  value: string,
  start: number,
  end: number,
  format: Format,
): { value: string; start: number; end: number } {
  if (format === "bold" || format === "italic") {
    const mark = format === "bold" ? "**" : "*";
    const selected = value.slice(start, end);
    // Keep spaces outside the marks: "*word *" wouldn't be read as italic.
    const inner = selected.trim() || `${format} text`;
    const before = selected.length - selected.trimStart().length;
    const after = selected.trim() ? selected.length - selected.trimEnd().length : 0;
    const from = start + before;
    const to = end - after;
    const text = `${mark}${inner}${mark}`;
    return {
      value: value.slice(0, from) + text + value.slice(selected.trim() ? to : end),
      start: from + mark.length,
      end: from + mark.length + inner.length,
    };
  }
  const lineStart = value.lastIndexOf("\n", start - 1) + 1;
  const found = value.indexOf("\n", Math.max(end - (end > start ? 1 : 0), start));
  const lineEnd = found === -1 ? value.length : found;
  const lines = value
    .slice(lineStart, lineEnd)
    .split("\n")
    .map((line, i) => {
      const prefix = format === "heading" ? "## " : format === "bullets" ? "- " : `${i + 1}. `;
      return prefix + line.replace(/^\s*(#{1,3}|[-*•]|\d{1,3}[.)])\s+/, "");
    })
    .join("\n");
  return {
    value: value.slice(0, lineStart) + lines + value.slice(lineEnd),
    start: lineStart,
    end: lineStart + lines.length,
  };
}
