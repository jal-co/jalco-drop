import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { S3Store } from "../src/platform/s3-store.ts";

const paths = [];
const server = createServer((request, response) => {
  paths.push(request.url);
  response.writeHead(404).end();
});
let store;

before(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  store = new S3Store({ endpoint: `http://127.0.0.1:${server.address().port}`, bucket: "drops", region: "auto", accessKeyId: "test", secretAccessKey: "test" });
});
after(() => server.close());

test("keys with . or .. segments never leave the bucket", async () => {
  for (const key of ["../otherbucket/x", "a/../../otherbucket/x", "./x", "a/.", ".."]) {
    paths.length = 0;
    await assert.rejects(store.head(key), /storage key/, key);
    await assert.rejects(store.get(key), /storage key/, key);
    await assert.rejects(store.put(key, "x"), /storage key/, key);
    await assert.rejects(store.delete(key), /storage key/, key);
    assert.deepEqual(paths, [], `${key} reached ${paths.join(", ")}`);
  }
});

test("ordinary keys stay under the bucket", async () => {
  paths.length = 0;
  await store.head("my-skill");
  await store.head("cards/my.skill");
  await store.head("a..b/..c");
  assert.deepEqual(paths, ["/drops/my-skill", "/drops/cards/my.skill", "/drops/a..b/..c"]);
});
