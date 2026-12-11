// The brief is stored as plain text and turned into a few safe building blocks here:
// paragraphs, bullet lists, numbered lists and links. No HTML is ever stored or
// rendered from it, so a brief can't inject markup or scripts into the student's page.

export type Inline = { text: string } | { text: string; href: string };
/** A paragraph keeps its single line breaks: each line is one entry. */
export type Block =
  { type: "paragraph"; lines: Inline[][] } | { type: "bullets" | "numbered"; items: Inline[][] };

export const MAX_INSTRUCTIONS_LENGTH = 20_000;

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*\d{1,3}[.)]\s+(.*)$/;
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
    const bullet = BULLET.exec(line);
    const numbered = bullet ? null : NUMBERED.exec(line);
    const type = bullet ? "bullets" : numbered ? "numbered" : "paragraph";
    const content = linkify((bullet ?? numbered)?.[1] ?? line.trim());

    if (current?.type !== type) {
      current = type === "paragraph" ? { type, lines: [] } : { type, items: [] };
      blocks.push(current);
    }
    if (current.type === "paragraph") current.lines.push(content);
    else current.items.push(content);
  }
  return blocks;
}

export function linkify(text: string): Inline[] {
  const parts: Inline[] = [];
  let last = 0;
  for (const match of text.matchAll(URL)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) });
    parts.push({ text: match[0], href: match[0] });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
