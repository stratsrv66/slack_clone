import { decodeCursor, encodeCursor } from './cursor';

describe('cursor', () => {
  it('roundtrips an opaque cursor', () => {
    const date = new Date('2026-04-28T10:11:12.000Z');
    const id = '11111111-2222-3333-4444-555555555555';
    const encoded = encodeCursor(date, id);
    const decoded = decodeCursor(encoded);
    expect(decoded?.id).toBe(id);
    expect(decoded?.createdAt.toISOString()).toBe(date.toISOString());
  });

  it('rejects malformed cursors', () => {
    expect(decodeCursor('not-base64-!@#')).toBeNull();
    expect(decodeCursor('')).toBeNull();
  });
});
