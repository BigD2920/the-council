// Small, dependency-free Markdown renderer for trusted formatting only.
// Raw HTML is never interpreted. Links are limited to http(s) and mailto.
const safeUrl = value => /^(https?:\/\/|mailto:)/i.test(value.trim()) ? value.trim() : "";

function inline(source, escapeHtml) {
  const tokens = [];
  const hold = html => { const key = "\u0000" + tokens.length + "\u0000"; tokens.push(html); return key; };
  let text = String(source ?? "");
  text = text.replace(/\[([^\]]+)\]\(([^\s)]+)(?:\s+["'][^"']*["'])?\)/g, (_, label, rawUrl) => {
    const url = safeUrl(rawUrl);
    return hold(url ? '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(label) + '</a>' : escapeHtml(label));
  });
  text = escapeHtml(text);
  text = text.replace(/`([^`\n]+)`/g, "<code>$1</code>");
  text = text.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/__([^_\n]+)__/g, "<strong>$1</strong>");
  text = text.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
  text = text.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  text = text.replace(/(^|[^_])_([^_\n]+)_/g, "$1<em>$2</em>");
  return text.replace(/\u0000(\d+)\u0000/g, (_, i) => tokens[Number(i)]);
}

export function renderMarkdown(value, escapeHtml) {
  const source = String(value ?? "").replace(/\r\n?/g, "\n");
  const lines = source.split("\n");
  const out = [];
  let paragraph = [], list = null, code = null, codeLines = [];
  const flushParagraph = () => { if (paragraph.length) { out.push("<p>" + paragraph.map(x => inline(x, escapeHtml)).join("<br>") + "</p>"); paragraph = []; } };
  const flushList = () => { if (list) { out.push("</" + list + ">"); list = null; } };
  const flushCode = () => { if (code !== null) { out.push("<pre><code" + (code ? ' class="language-' + escapeHtml(code.replace(/[^a-z0-9_-]/gi, "")) + '"' : "") + ">" + escapeHtml(codeLines.join("\n")) + "</code></pre>"); code = null; codeLines = []; } };
  for (const line of lines) {
    const fence = line.match(/^\s*```\s*([\w+-]*)\s*$/);
    if (fence) {
      flushParagraph(); flushList();
      if (code === null) code = fence[1] || "";
      else flushCode();
      continue;
    }
    if (code !== null) { codeLines.push(line); continue; }
    if (!line.trim()) { flushParagraph(); flushList(); continue; }
    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) { flushParagraph(); flushList(); const level=heading[1].length; out.push("<h"+level+">"+inline(heading[2],escapeHtml)+"</h"+level+">"); continue; }
    if (/^\s*(---+|___+|\*\*\*+)\s*$/.test(line)) { flushParagraph(); flushList(); out.push("<hr>"); continue; }
    const quote = line.match(/^\s*>\s?(.*)$/);
    if (quote) { flushParagraph(); flushList(); out.push("<blockquote>"+inline(quote[1],escapeHtml)+"</blockquote>"); continue; }
    const item = line.match(/^\s*(?:[-*+]\s+|\d+[.)]\s+)(.*)$/);
    if (item) {
      flushParagraph();
      const next = /^\s*\d+[.)]\s+/.test(line) ? "ol" : "ul";
      if (list !== next) { flushList(); list = next; out.push("<"+list+">"); }
      out.push("<li>"+inline(item[1],escapeHtml)+"</li>");
      continue;
    }
    flushList(); paragraph.push(line);
  }
  flushParagraph(); flushList();
  if (code !== null) flushCode();
  return out.join("\n");
}
