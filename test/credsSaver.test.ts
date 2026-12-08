import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCredsSaver } from '../src/auth/credsSaver.js';

const noWait = (): Promise<void> => Promise.resolve();
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 10));

test('a failed save is reported and retried, never rejected', async () => {
  let calls = 0;
  const errors: unknown[] = [];
  const save = createCredsSaver(
    async () => {
      calls += 1;
      if (calls < 3) throw new Error('connect ECONNREFUSED');
    },
    { onError: (e) => errors.push(e), stopped: () => false, wait: noWait },
  );
  save();
  await settle();
  assert.equal(calls, 3);
  assert.equal(errors.length, 2);
});

test('updates during a save coalesce into one more save', async () => {
  let calls = 0;
  let release!: () => void;
  const save = createCredsSaver(
    () => {
      calls += 1;
      return calls === 1 ? new Promise<void>((r) => (release = r)) : Promise.resolve();
    },
    { onError: () => {}, stopped: () => false, wait: noWait },
  );
  save();
  save();
  save();
  save();
  release();
  await settle();
  assert.equal(calls, 2);
});

test('stops retrying once the socket is gone', async () => {
  let calls = 0;
  let stopped = false;
  const save = createCredsSaver(
    async () => {
      calls += 1;
      stopped = true;
      throw new Error('down');
    },
    { onError: () => {}, stopped: () => stopped, wait: noWait },
  );
  save();
  await settle();
  assert.equal(calls, 1);
});

test('an onError that throws does not stop the saving', async () => {
  let calls = 0;
  const save = createCredsSaver(
    async () => {
      calls += 1;
      if (calls === 1) throw new Error('down');
    },
    {
      onError: () => {
        throw new Error('reporter broke');
      },
      stopped: () => false,
      wait: noWait,
    },
  );
  save();
  await settle();
  assert.equal(calls, 2);
});
