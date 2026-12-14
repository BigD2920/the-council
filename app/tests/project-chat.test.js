import test from "node:test";
import assert from "node:assert/strict";
import { assignLegacyChatToProject, messagesForProject } from "../src/project-chat.js";

test("legacy unscoped messages are assigned once to the active project",()=>{
 const migrated=assignLegacyChatToProject([{role:"user",text:"oud"},{role:"assistant",text:"oud antwoord",projectId:"project-b"}],"project-a");
 assert.equal(migrated[0].projectId,"project-a");
 assert.equal(migrated[1].projectId,"project-b");
});
test("project history never leaks into another project",()=>{
 const messages=[{role:"user",text:"A",projectId:"a"},{role:"assistant",text:"B",projectId:"b"},{role:"assistant",text:"A2",projectId:"a"}];
 assert.deepEqual(messagesForProject(messages,"a").map(x=>x.text),["A","A2"]);
 assert.deepEqual(messagesForProject(messages,"b").map(x=>x.text),["B"]);
 assert.deepEqual(messagesForProject(messages,"missing"),[]);
});
