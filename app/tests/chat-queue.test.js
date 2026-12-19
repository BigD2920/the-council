import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_QUEUE_ITEMS,
  createChatQueue,
  enqueueMessage,
  dequeueNext,
  removeQueued,
  moveQueuedToFront,
  popForEdit,
  queueForProject,
  chatQueueView,
} from "../src/chat-queue.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("enqueueMessage, FIFO dequeueNext, and project scoping work without losing attachments", () => {
  const q = createChatQueue();
  assert.equal(enqueueMessage(q, { projectId: "p1", text: "   " }).ok, false);

  const a = enqueueMessage(q, { projectId: "p1", text: "Eerste vervolgvraag" });
  const b = enqueueMessage(q, { projectId: "p2", text: "Andere projectvraag" });
  const c = enqueueMessage(q, {
    projectId: "p1",
    text: "",
    attachment: { dataUrl: "data:image/jpeg;base64,ABC", name: "screen.jpg" },
  });
  assert.equal(a.ok, true);
  assert.equal(b.ok, true);
  assert.equal(c.ok, true);
  assert.equal(queueForProject(q, "p1").length, 2);
  assert.equal(queueForProject(q, "p2").length, 1);

  // Dequeue prefers active project p1 first
  const first = dequeueNext(q, "p1");
  assert.equal(first.text, "Eerste vervolgvraag");
  const second = dequeueNext(q, "p1");
  assert.equal(second.attachment.name, "screen.jpg");
  // Project p1 is leeg: het bericht van p2 blijft staan en wordt niet teruggegeven.
  assert.equal(dequeueNext(q, "p1"), null);
  assert.equal(queueForProject(q, "p2").length, 1);
  // Zonder projectId blijft de globale FIFO werken.
  const third = dequeueNext(q);
  assert.equal(third.projectId, "p2");
  assert.equal(dequeueNext(q, "p1"), null);
});

test("dequeueNext houdt projecten gescheiden en bewaart FIFO per project", () => {
  const q = createChatQueue();
  enqueueMessage(q, { projectId: "A", text: "A1" });
  enqueueMessage(q, { projectId: "B", text: "B1" });
  enqueueMessage(q, { projectId: "A", text: "A2" });
  enqueueMessage(q, { projectId: "B", text: "B2" });

  // Project C heeft niets: mag nooit een bericht van A of B pakken.
  assert.equal(dequeueNext(q, "C"), null);
  assert.equal(q.items.length, 4);

  assert.equal(dequeueNext(q, "A").text, "A1");
  assert.equal(dequeueNext(q, "B").text, "B1");
  assert.equal(dequeueNext(q, "A").text, "A2");
  assert.equal(dequeueNext(q, "A"), null);
  assert.equal(dequeueNext(q, "B").text, "B2");
  assert.equal(dequeueNext(q, "B"), null);
});

test("lege project-ID is een eigen scope en valt nooit terug op globale FIFO", () => {
  const q = createChatQueue();
  enqueueMessage(q, { projectId: "A", text: "A1" });
  enqueueMessage(q, { text: "Zonder project" });
  enqueueMessage(q, { projectId: "", text: "Leeg project" });

  // Globale FIFO (null/undefined) pakt het eerste item, ongeacht project.
  assert.equal(dequeueNext(q, null).text, "A1");
  // Een lege string scope't op de lege project-ID en pakt nooit "B" of iets anders.
  assert.equal(dequeueNext(q, "").text, "Zonder project");
  assert.equal(dequeueNext(q, "").text, "Leeg project");
  enqueueMessage(q, { projectId: "B", text: "B1" });
  assert.equal(dequeueNext(q, ""), null);
  assert.equal(q.items.length, 1);
  assert.equal(dequeueNext(q, "B").text, "B1");
});

test("moveQueuedToFront, popForEdit, removeQueued, and MAX_QUEUE_ITEMS cap work reliably", () => {
  const q = createChatQueue();
  const r1 = enqueueMessage(q, { projectId: "p1", text: "Een" });
  const r2 = enqueueMessage(q, { projectId: "p1", text: "Twee" });
  const r3 = enqueueMessage(q, { projectId: "p1", text: "Drie" });

  assert.equal(moveQueuedToFront(q, r3.item.id), true);
  assert.equal(q.items[0].text, "Drie");

  const edited = popForEdit(q, r2.item.id);
  assert.equal(edited.text, "Twee");
  assert.equal(q.items.length, 2);

  assert.equal(removeQueued(q, r1.item.id), true);
  assert.equal(removeQueued(q, "missing"), false);
  assert.equal(q.items.length, 1);

  for (let i = 0; i < MAX_QUEUE_ITEMS - 1; i++) {
    assert.equal(enqueueMessage(q, { projectId: "p1", text: `Bericht ${i}` }).ok, true);
  }
  const overflow = enqueueMessage(q, { projectId: "p1", text: "Te veel" });
  assert.equal(overflow.ok, false);
  assert.match(overflow.error, /vol/);
});

test("chatQueueView escapes HTML, shows count and attachment badge, and supports collapse", () => {
  const q = createChatQueue();
  assert.equal(chatQueueView(q, "p1", esc), "");

  enqueueMessage(q, {
    projectId: "p1",
    text: "<script>alert(1)</script> eerste",
    attachment: { dataUrl: "data:image/jpeg;base64,AAA", name: "shot.jpg" },
  });
  enqueueMessage(q, { projectId: "p1", text: "Tweede bericht" });

  const html = chatQueueView(q, "p1", esc);
  assert.match(html, /Berichten in wachtrij/);
  assert.match(html, /queue-count">2</);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /data-queue-front/);
  assert.match(html, /data-queue-edit/);
  assert.match(html, /data-queue-del/);
  assert.match(html, /🖼️/);

  q.collapsed = true;
  const collapsedHtml = chatQueueView(q, "p1", esc);
  assert.match(collapsedHtml, /queue-count">2</);
  assert.doesNotMatch(collapsedHtml, /queue-list/);
});
