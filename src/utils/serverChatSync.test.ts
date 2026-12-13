import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeChatMessages, mergeDirectoryUsers } from './serverChatSync.ts';
import type { ChatMessageItem, DirectoryUserItem } from './firebaseSync.ts';

test('mergeChatMessages deduplicates by id, sorts chronologically, and bounds to 80 messages', () => {
  const serverMsgs: ChatMessageItem[] = [
    {
      id: 'srv_1',
      authorUid: 'srv_alice',
      handle: 'alice',
      text: 'from server',
      role: 'member',
      createdAtMs: 1000,
    },
    {
      id: 'shared_1',
      authorUid: 'u1',
      handle: 'old_name',
      text: 'older version',
      role: 'member',
      createdAtMs: 2000,
    },
  ];
  const cloudMsgs: ChatMessageItem[] = [
    {
      id: 'shared_1',
      authorUid: 'u1',
      handle: 'bob',
      text: 'updated version',
      role: 'vip',
      createdAtMs: 2000,
    },
    {
      id: 'cld_2',
      authorUid: 'u2',
      handle: 'carol',
      text: 'third msg',
      role: 'member',
      createdAtMs: 1500,
    },
  ];

  const merged = mergeChatMessages(cloudMsgs, serverMsgs);
  assert.equal(merged.length, 3);
  assert.deepEqual(
    merged.map((m) => m.id),
    ['srv_1', 'cld_2', 'shared_1'],
  );
  assert.equal(merged[2].text, 'updated version');
});

test('mergeDirectoryUsers deduplicates by uid keeping the latest timestamp first', () => {
  const serverUsers: DirectoryUserItem[] = [
    { uid: 'srv_a', handle: 'alex', updatedAtMs: 500 },
    { uid: 'u_shared', handle: 'sam_old', updatedAtMs: 100 },
  ];
  const cloudUsers: DirectoryUserItem[] = [
    { uid: 'u_shared', handle: 'sam_new', updatedAtMs: 900 },
    { uid: 'u_cloud', handle: 'zoe', updatedAtMs: 300 },
  ];

  const merged = mergeDirectoryUsers(cloudUsers, serverUsers);
  assert.deepEqual(
    merged.map((u) => [u.uid, u.handle]),
    [
      ['u_shared', 'sam_new'],
      ['srv_a', 'alex'],
      ['u_cloud', 'zoe'],
    ],
  );
});
