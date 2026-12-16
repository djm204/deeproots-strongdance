import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {beforeEach, mock, test} from 'node:test';
import defaults from '../content/default.json' with {type: 'json'};

let stored;
let beforePut;
let headCalls;
class BlobPreconditionFailedError extends Error {}
class BlobNotFoundError extends Error {}

function store(content) {
  const body = JSON.stringify(content);
  stored = {body, etag: '"' + createHash('sha256').update(body).digest('hex') + '"'};
}

mock.module('@vercel/blob', {
  namedExports: {
    BlobNotFoundError,
    BlobPreconditionFailedError,
    async get(path, options) {
      assert.equal(path, 'content/site.json');
      assert.equal(options.access, 'private');
      assert.equal(options.useCache, false);
      if (!stored) return null;
      const etag = options.headers?.['Accept-Encoding'] === 'identity' ? stored.etag : 'W/' + stored.etag;
      return {statusCode: 200, blob: {etag}, stream: new Response(stored.body).body};
    },
    async head(path) {
      assert.equal(path, 'content/site.json');
      headCalls++;
      if (!stored) throw new BlobNotFoundError();
      return {etag: stored.etag};
    },
    async put(path, body, options) {
      assert.equal(path, 'content/site.json');
      beforePut?.();
      if (options.ifMatch && options.ifMatch !== stored?.etag) throw new BlobPreconditionFailedError();
      if (options.allowOverwrite === false && stored) throw new Error('Blob already exists');
      store(JSON.parse(body));
      return {etag: stored.etag};
    },
    async list() { throw new Error('Unexpected list request'); }
  }
});

process.env.BLOB_READ_WRITE_TOKEN = 'local-publishing-fixture';
const {ContentConflict, readContent, writeContent} = await import('../lib/content.js');
const draft = {...defaults, hero: {...defaults.hero, headline: 'Edited headline'}};

beforeEach(() => {
  store(defaults);
  beforePut = undefined;
  headCalls = 0;
});

test('a fresh editor can publish using the revision from its read', async () => {
  const {content, revision} = await readContent();
  assert.deepEqual(content, defaults);
  assert.equal(revision, stored.etag);
  const published = await writeContent(draft, revision);
  assert.deepEqual(await readContent(), {content: draft, revision: published.etag});
  assert.equal(headCalls, 0);
});

test('older published content does not expose the removed private video', async () => {
  store({
    ...defaults,
    videos: {...defaults.videos, items: [...defaults.videos.items, {title: 'Bhangra Music', id: 'RRQlrgtBlIw'}]}
  });
  const {content} = await readContent();
  assert.deepEqual(content.videos.items, defaults.videos.items);
});

test('an already-open editor can still publish if its weak revision is current', async () => {
  await writeContent(draft, 'W/' + stored.etag);
  assert.deepEqual((await readContent()).content, draft);
  assert.equal(headCalls, 1);
});

test('a stale weak revision cannot overwrite a more recent edit', async () => {
  const older = 'W/' + stored.etag;
  store(draft);
  await assert.rejects(writeContent(defaults, older), ContentConflict);
  assert.deepEqual((await readContent()).content, draft);
});

test('a write after the metadata lookup still checks the revision atomically', async () => {
  const earlier = 'W/' + stored.etag;
  const concurrent = {...defaults, hero: {...defaults.hero, headline: 'Concurrent edit'}};
  beforePut = () => store(concurrent);
  await assert.rejects(writeContent(draft, earlier), ContentConflict);
  assert.deepEqual((await readContent()).content, concurrent);
});

test('a first publish can create the content and rejects a competing first publish', async () => {
  stored = undefined;
  assert.equal((await readContent()).revision, null);
  await writeContent(draft, '');
  await assert.rejects(writeContent(defaults, ''), ContentConflict);
  assert.deepEqual((await readContent()).content, draft);
});
