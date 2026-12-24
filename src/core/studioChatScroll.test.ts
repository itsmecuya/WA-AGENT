import test from 'node:test';
import assert from 'node:assert/strict';
import type { StudioMessageRecord } from './autoReadStoryTypes.ts';
import {
  areStudioMessageListsEqual,
  computePrependedScrollTop,
  countNewTrailingMessages,
  isNearScrollBottom,
  mergeStudioMessages,
} from './studioChatScroll.ts';

function makeMsg(overrides: Partial<StudioMessageRecord> & { id: string; messageId: string; timestampMs: number }): StudioMessageRecord {
  return {
    chatId: '628111@s.whatsapp.net',
    senderId: '628111@s.whatsapp.net',
    senderName: 'Budi',
    direction: 'INCOMING',
    messageKind: 'TEXT',
    textContent: `msg-${overrides.messageId}`,
    mediaAvailability: 'NONE',
    openedInStudio: true,
    archivedAtMs: overrides.timestampMs,
    ...overrides,
  };
}

test('mergeStudioMessages keeps chronological order (oldest top, newest bottom) and deduplicates by id and chatId::messageId', () => {
  const existing = [
    makeMsg({ id: 'm3', messageId: 'WA3', timestampMs: 3000, textContent: 'terbaru' }),
    makeMsg({ id: 'm1', messageId: 'WA1', timestampMs: 1000, textContent: 'tertua' }),
  ];
  const incoming = [
    makeMsg({ id: 'm2', messageId: 'WA2', timestampMs: 2000, textContent: 'tengah' }),
    makeMsg({ id: 'm3', messageId: 'WA3', timestampMs: 3000, textContent: 'terbaru diedit', editedAtMs: 3500 }),
    makeMsg({ id: 'm1-dup', messageId: 'WA1', timestampMs: 1000, textContent: 'tertua' }),
  ];

  const merged = mergeStudioMessages(existing, incoming);
  assert.deepEqual(
    merged.map((m) => m.messageId),
    ['WA1', 'WA2', 'WA3']
  );
  assert.equal(merged.length, 3);
  assert.equal(merged[2].textContent, 'terbaru diedit');
  assert.equal(merged[2].editedAtMs, 3500);
});

test('mergeStudioMessages stays deterministic on identical timestamps across pagination and live events', () => {
  const pageOlder = [
    makeMsg({ id: 'a', messageId: 'ID_B', timestampMs: 5000 }),
    makeMsg({ id: 'b', messageId: 'ID_A', timestampMs: 5000 }),
  ];
  const liveOverlap = [
    makeMsg({ id: 'a', messageId: 'ID_B', timestampMs: 5000 }),
    makeMsg({ id: 'c', messageId: 'ID_C', timestampMs: 5000 }),
    makeMsg({ id: 'd', messageId: 'ID_D', timestampMs: 6000 }),
  ];

  const merged = mergeStudioMessages(pageOlder, liveOverlap);
  assert.deepEqual(
    merged.map((m) => m.messageId),
    ['ID_A', 'ID_B', 'ID_C', 'ID_D']
  );
  assert.equal(merged.length, 4);
});

test('isNearScrollBottom accurately distinguishes bottom pinning vs reading older messages', () => {
  assert.equal(
    isNearScrollBottom({ scrollTop: 0, scrollHeight: 400, clientHeight: 500 }, 120),
    true
  );
  assert.equal(
    isNearScrollBottom({ scrollTop: 900, scrollHeight: 1500, clientHeight: 500 }, 120),
    true
  );
  assert.equal(
    isNearScrollBottom({ scrollTop: 880, scrollHeight: 1500, clientHeight: 500 }, 120),
    true
  );
  assert.equal(
    isNearScrollBottom({ scrollTop: 700, scrollHeight: 1500, clientHeight: 500 }, 120),
    false
  );
  assert.equal(
    isNearScrollBottom({ scrollTop: 0, scrollHeight: 2000, clientHeight: 500 }, 120),
    false
  );
});

test('computePrependedScrollTop preserves viewport anchor when older messages are prepended', () => {
  const nextTop = computePrependedScrollTop({
    prevScrollTop: 40,
    prevScrollHeight: 1200,
    nextScrollHeight: 2050,
  });
  assert.equal(nextTop, 890);

  // Never moves backwards or negative if container shrinks unexpectedly
  assert.equal(
    computePrependedScrollTop({
      prevScrollTop: 100,
      prevScrollHeight: 1200,
      nextScrollHeight: 1100,
    }),
    100
  );
});

test('countNewTrailingMessages counts only newly appended messages and ignores prepended history', () => {
  const existing = [
    makeMsg({ id: 'm10', messageId: 'WA10', timestampMs: 10000 }),
    makeMsg({ id: 'm11', messageId: 'WA11', timestampMs: 11000 }),
  ];

  const olderPage = [
    makeMsg({ id: 'm8', messageId: 'WA08', timestampMs: 8000 }),
    makeMsg({ id: 'm9', messageId: 'WA09', timestampMs: 9000 }),
    makeMsg({ id: 'm10', messageId: 'WA10', timestampMs: 10000 }),
  ];
  assert.equal(countNewTrailingMessages(existing, olderPage), 0);

  const livePage = [
    makeMsg({ id: 'm11', messageId: 'WA11', timestampMs: 11000 }),
    makeMsg({ id: 'm12', messageId: 'WA12', timestampMs: 12000 }),
    makeMsg({ id: 'm13', messageId: 'WA13', timestampMs: 13000 }),
    makeMsg({ id: 'm13-dup', messageId: 'WA13', timestampMs: 13000 }),
  ];
  assert.equal(countNewTrailingMessages(existing, livePage), 2);

  // Initial empty load must not increment unread badge
  assert.equal(countNewTrailingMessages([], livePage), 0);
});

test('areStudioMessageListsEqual detects unchanged snapshots and metadata updates', () => {
  const base = [makeMsg({ id: 'm1', messageId: 'WA1', timestampMs: 1000, textContent: 'halo' })];
  const sameCopy = [makeMsg({ id: 'm1', messageId: 'WA1', timestampMs: 1000, textContent: 'halo' })];
  const edited = [makeMsg({ id: 'm1', messageId: 'WA1', timestampMs: 1000, textContent: 'halo!', editedAtMs: 1500 })];

  assert.equal(areStudioMessageListsEqual(base, sameCopy), true);
  assert.equal(areStudioMessageListsEqual(base, edited), false);
});

test('mergeStudioMessages orders same-second messages by archivedAtMs before lexicographical messageId', () => {
  const sameSecTs = 1798140350000;
  const userCmd = makeMsg({
    id: '130533099106493@lid::AC1DEBF3C77AFC85F628AC076C3DFFA5',
    messageId: 'AC1DEBF3C77AFC85F628AC076C3DFFA5',
    timestampMs: sameSecTs,
    archivedAtMs: 1798140350356,
    textContent: '.rvo',
  });
  const botReply = makeMsg({
    id: '130533099106493@lid::3EB0F3DFF8926D03D2F6C4',
    messageId: '3EB0F3DFF8926D03D2F6C4',
    timestampMs: sameSecTs,
    archivedAtMs: 1798140350826,
    textContent: 'WhatsApp tidak menyertakan payload media lengkap pada reply View Once ini.',
    quoted: { stanzaId: userCmd.messageId, messageKind: 'TEXT' },
  });

  // Even though '3EB0...' sorts before 'AC1D...' lexicographically, archivedAtMs preserves arrival order.
  const merged = mergeStudioMessages([botReply], [userCmd]);
  assert.deepEqual(
    merged.map((m) => m.messageId),
    [userCmd.messageId, botReply.messageId]
  );

  // A newer same-second reply must still increment the trailing unread count when user scrolled up.
  assert.equal(countNewTrailingMessages([userCmd], [userCmd, botReply]), 1);
  // Reverse order (older same-second command arriving late) must not increment trailing count.
  assert.equal(countNewTrailingMessages([botReply], [userCmd, botReply]), 0);
});
