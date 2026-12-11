// How every stored file is sent back: always as a download, with our own type.

/**
 * Always an attachment, never shown inline, and the browser mustn't guess the type,
 * so an uploaded file can never run as a page on our site.
 */
export function downloadResponse(
  bytes: Uint8Array,
  file: { fileName: string; mimeType: string },
): Response {
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": file.mimeType,
      "content-length": String(bytes.length),
      "content-disposition": attachmentHeader(file.fileName),
      "x-content-type-options": "nosniff",
      "cache-control": "private, no-store",
    },
  });
}

/** RFC 6266: a plain-ASCII fallback name plus the exact UTF-8 name. */
function attachmentHeader(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]|["\\]/g, "_");
  // encodeURIComponent leaves ' ( ) * alone, but ' is a delimiter in filename* (O'Brien.pdf).
  const utf8 = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}
