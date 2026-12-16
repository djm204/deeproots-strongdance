import {mountPreview} from './preview.js';

const form = document.querySelector('#editor');
mountPreview(form);
const publish = form.querySelector('button[type="submit"]');
const status = document.querySelector('#publish-status');
let changed = false;
let saving = false;
let editCount = 0;

form.addEventListener('input', () => {
  changed = true;
  editCount += 1;
  publish.disabled = saving;
  status.textContent = 'Unpublished changes.';
});
form.addEventListener('invalid', event => {
  event.target.closest('details').open = true;
}, true);
window.addEventListener('beforeunload', event => {
  if (changed) {
    event.preventDefault();
    event.returnValue = true;
  }
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (saving || !changed) return;
  const submittedEdit = editCount;
  const fields = Object.fromEntries(new FormData(form));
  saving = true;
  publish.disabled = true;
  status.textContent = 'Publishing…';
  try {
    const response = await fetch('/api/cms', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({fields, revision: form.dataset.revision})
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'Could not publish.');
    form.dataset.revision = payload.revision;
    changed = editCount !== submittedEdit;
    status.textContent = changed ? 'Published. You have newer unpublished edits.' : 'Published to the live site.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    saving = false;
    publish.disabled = !changed;
  }
});
