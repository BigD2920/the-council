import test from "node:test";
import assert from "node:assert/strict";
import { renderMarkdown } from "../src/chat-render.js";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

test("renders common assistant Markdown blocks",()=>{
 const html=renderMarkdown("# Resultaat\n\nDit is **belangrijk** en *nuttig*.\n\n- Eerste punt\n- Tweede `punt`\n\n1. Stap één\n2. Stap twee\n\n```js\nconst x = 1;\n```",esc);
 assert.match(html,/<h1>Resultaat<\/h1>/);
 assert.match(html,/<strong>belangrijk<\/strong>/);
 assert.match(html,/<ul>[\s\S]*<li>Eerste punt<\/li>/);
 assert.match(html,/<ol>[\s\S]*<li>Stap één<\/li>/);
 assert.match(html,/<pre><code class="language-js">const x = 1;<\/code><\/pre>/);
});
test("escapes raw HTML and rejects unsafe link schemes",()=>{
 const html=renderMarkdown('<img src=x onerror="alert(1)"> [klik](javascript:alert(1)) [veilig](https://example.com)',esc);
 assert.ok(!html.includes("<img"));
 assert.ok(!html.includes("javascript:"));
 assert.match(html,/&lt;img/);
 assert.match(html,/veilig/);
 assert.match(html,/href="https:\/\/example.com"/);
});
test("handles unclosed code fences and plain text",()=>{
 assert.equal(renderMarkdown("Gewone tekst",esc),"<p>Gewone tekst</p>");
 assert.match(renderMarkdown("```\n<svg>\n",esc),/<pre><code>&lt;svg&gt;/);
});

test("stopt een tabel bij een volgende lijst-, kop-, quote- of codelijn met een pijp",()=>{
 const html=renderMarkdown("| Model | Score |\n| --- | ---: |\n| Claude | 95 |\n- punt | uitleg\n## Kop | met pijp\n> quote | met pijp\n```\ncode | met pijp\n```",esc);
 assert.ok(html.includes("</tbody></table>\n<ul>\n<li>punt | uitleg</li>"),html);
 assert.ok(html.includes("<h2>Kop | met pijp</h2>"),html);
 assert.ok(html.includes("<blockquote>quote | met pijp</blockquote>"),html);
 assert.ok(html.includes("<pre><code>code | met pijp</code></pre>"),html);
 assert.ok(!html.includes("<td>punt | uitleg</td>"),html);
});

test("renders simple Markdown tables",()=>{
 const html=renderMarkdown("| Model | Score |\n| --- | ---: |\n| Claude | 95 |\n| Gemini | 91 |",esc);
 assert.ok(html.includes("<table><thead><tr><th>Model</th><th>Score</th></tr></thead><tbody>"));
 assert.ok(html.includes("<td>Claude</td><td>95</td>"));
});

test("geescapete pijp in een tabelcel blijft in dezelfde cel",()=>{
 const html=renderMarkdown("| Expressie | Uitleg |\n| --- | --- |\n| a \\| b | of-expressie |\n| c | d \\| e |",esc);
 assert.ok(html.includes("<tr><th>Expressie</th><th>Uitleg</th></tr>"),html);
 assert.ok(html.includes("<td>a | b</td><td>of-expressie</td>"),html);
 assert.ok(html.includes("<td>c</td><td>d | e</td>"),html);
 assert.ok(!html.includes("<td>a \\</td>"),html);
});

test("telt backslashes: even aantal voor een pijp splitst de cel, oneven escapet",()=>{
 const even = renderMarkdown("| A | B |\n| --- | --- |\n| x " + "\\\\" + "| y |",esc);
 assert.ok(even.includes("<tr><th>A</th><th>B</th></tr>"),even);
 assert.ok(even.includes("<td>x \\</td><td>y</td>"),even);

 const odd = renderMarkdown("| A | B | C |\n| --- | --- | --- |\n| p " + "\\\\\\" + "| q | r |",esc);
 assert.ok(odd.includes("<td>p \\| q</td><td>r</td>"),odd);
});

test("preserves inline code and snake_case identifiers without corrupting underscores or links",()=>{
 const html=renderMarkdown("Gebruik `the_council_lib` en `[geen link](https://example.com)` en `*letterlijk*` bij save_app_state met _echte nadruk_.",esc);
 assert.ok(html.includes("<code>the_council_lib</code>"),html);
 assert.ok(html.includes("<code>[geen link](https://example.com)</code>"),html);
 assert.ok(html.includes("<code>*letterlijk*</code>"),html);
 assert.ok(html.includes("save_app_state"),html);
 assert.ok(!html.includes("save<em>app</em>state"),html);
 assert.ok(html.includes("<em>echte nadruk</em>"),html);
});

test("strips NUL bytes so placeholder tokens cannot be injected",()=>{
 const html=renderMarkdown("Voor \u00000\u0000 en [link](https://example.com)",esc);
 assert.ok(!html.includes("\u0000"));
 assert.match(html,/Voor 0 en <a href="https:\/\/example\.com"/);
});
