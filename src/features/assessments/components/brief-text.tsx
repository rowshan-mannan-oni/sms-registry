import { Fragment } from "react";
import { type Inline, parseBrief } from "../brief";

/**
 * The brief as students read it: a document measure (68ch) and 16px text, because it's
 * long reading, not dense data. Built from parsed blocks, never from HTML.
 */
export function BriefText({ text }: { text: string }) {
  const blocks = parseBrief(text);
  if (blocks.length === 0) {
    return (
      <p className="text-muted-ink">
        No instructions yet. Check the files below or ask your tutor.
      </p>
    );
  }

  return (
    <div className="flex max-w-[68ch] flex-col gap-4 text-base leading-[1.6]">
      {blocks.map((block, i) =>
        block.type === "heading" ? (
          // h3: the page has its h1 and the brief section's h2 above.
          <h3 key={i} className="mt-2 text-lg font-semibold">
            <InlineText parts={block.content} />
          </h3>
        ) : block.type === "paragraph" ? (
          <p key={i}>
            {block.lines.map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                <InlineText parts={line} />
              </Fragment>
            ))}
          </p>
        ) : (
          <List key={i} numbered={block.type === "numbered"}>
            {block.items.map((item, j) => (
              <li key={j}>
                <InlineText parts={item} />
              </li>
            ))}
          </List>
        ),
      )}
    </div>
  );
}

function List({ numbered, children }: { numbered: boolean; children: React.ReactNode }) {
  const className = "flex flex-col gap-1 pl-6 marker:text-muted-ink";
  return numbered ? (
    <ol className={`${className} list-decimal`}>{children}</ol>
  ) : (
    <ul className={`${className} list-disc`}>{children}</ul>
  );
}

function InlineText({ parts }: { parts: Inline[] }) {
  return parts.map((part, i) => (
    <Styled key={i} part={part}>
      <Linked part={part} />
    </Styled>
  ));
}

function Styled({ part, children }: { part: Inline; children: React.ReactNode }) {
  const italic = part.italic ? <em>{children}</em> : children;
  return part.bold ? <strong className="font-semibold">{italic}</strong> : italic;
}

function Linked({ part }: { part: Inline }) {
  return part.href ? (
    // Links a tutor typed; nofollow and noreferrer because they point off our site.
    <a
      href={part.href}
      rel="nofollow noreferrer"
      className="text-ledger font-semibold [overflow-wrap:anywhere] underline underline-offset-4"
    >
      {part.text}
    </a>
  ) : (
    part.text
  );
}
