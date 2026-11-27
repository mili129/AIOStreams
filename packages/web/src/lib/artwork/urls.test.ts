/* eslint-disable lingui/no-unlocalized-strings -- test names and fixtures */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const host = vi.hoisted(() => ({ tv: true }));
vi.mock('@/lib/hosts', () => ({
  currentHost: () => ({ tv: host.tv, name: 'test' }),
}));

vi.hoisted(() => {
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('window', { devicePixelRatio: 1.5 });
  vi.stubGlobal('innerWidth', 1280);
  vi.stubGlobal('screen', { width: 1920, height: 1080 });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});

import { backdropUrl, logoUrl, posterUrl, landscapeUrl } from './urls';

const client = {
  url: (path: string, q: Record<string, unknown>) => {
    const u = new URL(`http://s${path}`);
    for (const [k, v] of Object.entries(q))
      if (v != null) u.searchParams.set(k, String(v));
    return u.toString();
  },
} as never;

const item = {
  Id: 'a',
  Type: 'Movie',
  BackdropImageTags: ['b'],
  ImageTags: { Primary: 'p', Logo: 'l', Thumb: 't' },
} as never;

const width = (url: string | null) =>
  Number(new URL(url!).searchParams.get('maxWidth'));

describe('image width cap', () => {
  beforeEach(() => {
    host.tv = true;
  });

  it('caps TV backdrops and thumbs at 1280', () => {
    expect(width(backdropUrl(client, item, { maxWidth: 1920 }))).toBe(1280);
    expect(
      width(
        landscapeUrl(
          client,
          { ...(item as object), BackdropImageTags: [] } as never,
          { maxWidth: 1920 }
        )
      )
    ).toBe(1280);
  });

  it('leaves smaller TV backdrops, and Primary and Logo, alone', () => {
    expect(width(backdropUrl(client, item, { maxWidth: 320 }))).toBe(640);
    expect(width(posterUrl(client, item, { maxWidth: 1920 }))).toBeGreaterThan(
      1280
    );
    expect(width(logoUrl(client, item, { maxWidth: 1920 }))).toBeGreaterThan(
      1280
    );
  });

  it('does not cap on other hosts', () => {
    host.tv = false;
    expect(
      width(backdropUrl(client, item, { maxWidth: 1920 }))
    ).toBeGreaterThan(1280);
  });
});
