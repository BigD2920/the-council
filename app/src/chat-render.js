// Small, dependency-free Markdown renderer for trusted formatting only.
// Raw HTML is never interpreted. Links are limited to http(s) and mailto.
const safeUrl = value => /^(https?:\/\/|mailto:)/i.test(value.trim()) ? value.trim() : "";

function inline(source, escapeHtml) {
  const tokens = [];
  const hold = html => { const key = "\u0000" + tokens.length + "\u0000"; tokens.push(html); return key; };
  let text = String(source ?? "").replace(/\u0000/g, "");
  // Protect inline code spans first so links and emphasis inside backticks remain literal.
  text = text.replace(/`([^`\n]+)`/g, (_, code) => hold("<code>" + escapeHtml(code) + "</code>"));
  text = text.replace(/\[([^\]]+)\]\(([^\s)]+)(?:\s+["'][^"']*["'])?\)/g, (_, label, rawUrl) => {
    const url = safeUrl(rawUrl);
    return hold(url ? '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(label) + '</a>' : escapeHtml(label));
  });
  text = escapeHtml(text);
  text = text.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/__([^_\n]+)__/g, "<strong>$1</strong>");
  text = text.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
  text = text.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  text = text.replace(/(^|[\s(\[])_([^_\n]+)_(?=$|[\s.,!?;:)\]])/g, "$1<em>$2</em>");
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
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = line.match(/^\s*```\s*([\w+-]*)\s*$/);
    if (fence) {
      flushParagraph(); flushList();
      if (code === null) code = fence[1] || "";
      else flushCode();
      continue;
    }
    if (code !== null) { codeLines.push(line); continue; }
    if (!line.trim()) { flushParagraph(); flushList(); continue; }
    const tableSeparator = lines[i + 1] && /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i + 1]);
    if (line.includes("|") && tableSeparator) {
      flushParagraph(); flushList();
      const cells = row => {
        // Splits alleen op ongeëscapete pijpen; \| in een cel wordt een gewone pijp.
        const raw = row.trim();
        const parts = [];
        let cur = "";
        for (let k = 0; k < raw.length; k++) {
          const ch = raw[k];
          if (ch === "\\") {
            // Tel de hele reeks backslashes: alleen een oneven aantal escapet de pijp.
            let n = 1;
            while (raw[k + n] === "\\") n++;
            if (raw[k + n] === "|") {
              cur += "\\".repeat(Math.floor(n / 2));
              if (n % 2 === 1) cur += "|";
              else { parts.push(cur.trim()); cur = ""; }
              k += n;
              continue;
            }
            cur += "\\".repeat(n);
            k += n - 1;
            continue;
          }
          if (ch === "|") { parts.push(cur.trim()); cur = ""; }
          else cur += ch;
        }
        parts.push(cur.trim());
        if (parts.length && parts[0] === "") parts.shift();
        if (parts.length && parts[parts.length - 1] === "") parts.pop();
        return parts;
      };
      const header = cells(line);
      out.push("<table><thead><tr>" + header.map(cell => "<th>" + inline(cell, escapeHtml) + "</th>").join("") + "</tr></thead><tbody>");
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim() && !/^\s*(?:#{1,6}\s|```|~~~|>\s?|[-*+]\s+|\d+[.)]\s+|(?:---+|___+|\*\*\*+)\s*$)/.test(lines[i])) {
        out.push("<tr>" + cells(lines[i]).map(cell => "<td>" + inline(cell, escapeHtml) + "</td>").join("") + "</tr>");
        i++;
      }
      out.push("</tbody></table>");
      i--;
      continue;
    }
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
