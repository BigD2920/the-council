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

test("renders simple Markdown tables",()=>{
 const html=renderMarkdown("| Model | Score |\\n| --- | ---: |\\n| Claude | 95 |\\n| Gemini | 91 |",esc);
 assert.match(html,/<table><thead><tr><th>Model<\\/th><th>Score<\\/th><\\/tr><\\/thead><tbody>/);
 assert.match(html,/<td>Claude<\\/td><td>95<\\/td>/);
});
