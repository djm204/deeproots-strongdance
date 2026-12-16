import {createHash} from 'node:crypto';
import {BlobNotFoundError, BlobPreconditionFailedError, get, head, list, put} from '@vercel/blob';
import defaults from '../content/default.json' with {type: 'json'};

const contentKey = 'content/site.json';
const emailPattern = /^[a-zA-Z0-9][a-zA-Z0-9._+%'!-]*@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
export const defaultContent = defaults;

export function storageConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function mapContent(shape, visit, path = '') {
  if (typeof shape === 'string') return visit(shape, path);
  const at = key => mapContent(shape[key], visit, path ? `${path}.${key}` : key);
  if (Array.isArray(shape)) return shape.map((_, index) => at(index));
  return Object.fromEntries(Object.keys(shape).map(key => [key, at(key)]));
}

export function eachField(content, visit) {
  mapContent(content, visit);
}

function valueAt(object, path) {
  return path.split('.').reduce((item, key) => item && Object.hasOwn(item, key) ? item[key] : undefined, object);
}

export function validEmail(value) {
  return typeof value === 'string' && value.length <= 254 && emailPattern.test(value);
}

export function validateFields(fields) {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) throw new Error('The form is incomplete.');
  return mapContent(defaults, (_, path) => {
    const value = Object.hasOwn(fields, path) && typeof fields[path] === 'string' ? fields[path].trim() : '';
    if (!value || value.length > 2400) throw new Error(`Provide between 1 and 2,400 characters for ${path}.`);
    if (path.endsWith('Url')) {
      let url;
      try { url = new URL(value); } catch { throw new Error(`Enter a valid HTTPS link for ${path}.`); }
      if (url.protocol !== 'https:' || url.username || url.password) throw new Error(`Enter a valid HTTPS link for ${path}.`);
    }
    if (path.endsWith('.id') && !/^[a-zA-Z0-9_-]{11}$/.test(value)) throw new Error(`Enter an 11-character YouTube ID for ${path}.`);
    if (path === 'contact.email' && !validEmail(value)) throw new Error('Enter a valid contact email address.');
    return value;
  });
}

async function readBlob(path) {
  return get(path, {access: 'private', useCache: false});
}

export async function readContent() {
  if (!storageConfigured()) return {content: defaults, revision: null};
  // A compressed response can carry a weak ETag, which cannot be used for a conditional write.
  const blob = await get(contentKey, {
    access: 'private',
    useCache: false,
    headers: {'Accept-Encoding': 'identity'}
  });
  if (!blob) return {content: defaults, revision: null};
  if (blob.statusCode !== 200) throw new Error('Could not read site content.');
  const saved = await new Response(blob.stream).json();
  const content = mapContent(defaults, (fallback, path) => {
    const value = valueAt(saved, path);
    return typeof value === 'string' ? value : fallback;
  });
  return {content, revision: blob.blob.etag};
}

export class ContentConflict extends Error {
  constructor() {
    super('A newer version of the site was published. Keep a copy of your edits before reloading the editor.');
  }
}

async function writeRevision(revision) {
  if (!revision.startsWith('W/')) return revision;

  // Editors opened before the fix may still have a weak tag from the compressed response.
  try {
    const {etag} = await head(contentKey);
    if (revision === `W/${etag}`) return etag;
  } catch (error) {
    if (!(error instanceof BlobNotFoundError)) throw error;
  }
  throw new ContentConflict();
}

export async function writeContent(content, revision) {
  const ifMatch = await writeRevision(revision);
  try {
    return await put(contentKey, JSON.stringify(content), {
      access: 'private', addRandomSuffix: false, contentType: 'application/json',
      ...(ifMatch ? {ifMatch} : {allowOverwrite: false})
    });
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError || (!revision && await readBlob(contentKey))) {
      throw new ContentConflict();
    }
    throw error;
  }
}

export async function subscribe(email) {
  const address = email.trim().toLowerCase();
  const key = createHash('sha256').update(address).digest('hex');
  const path = `subscriptions/${key}.json`;
  try {
    await put(path, JSON.stringify({email: address, subscribedAt: new Date().toISOString()}), {
      access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'application/json'
    });
  } catch (error) {
    if (!await readBlob(path)) throw error;
  }
}

export function subscriberExport() {
  const encoder = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      controller.enqueue(encoder.encode('email,subscribed_at\r\n'));
      let cursor;
      do {
        const page = await list({prefix: 'subscriptions/', cursor, limit: 100});
        for (let index = 0; index < page.blobs.length; index += 10) {
          const batch = page.blobs.slice(index, index + 10);
          const records = await Promise.all(batch.map(async ({pathname}) => {
            const blob = await readBlob(pathname);
            return blob?.statusCode === 200 ? new Response(blob.stream).json() : null;
          }));
          for (const record of records) {
            if (record) controller.enqueue(encoder.encode(`"${record.email}","${record.subscribedAt}"\r\n`));
          }
        }
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      controller.close();
    }
  });
}
