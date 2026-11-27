/* eslint-disable lingui/no-unlocalized-strings -- test names and fixtures */
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import {
  refreshAfterPlayback,
  refreshPushed,
  COALESCE_MS,
  PUSH_AFTER_PLAYBACK_MS,
} from './watch-state';

// The hooks in the module need a session and server info; only the plain
// functions are tested, so the modules that pull them in are stubbed.
vi.mock('./session', () => ({ useSession: () => ({}) }));
vi.mock('./server-info', () => ({ useFeature: () => false }));
vi.mock('./queries', () => ({ useKey: () => [] }));

const KEY = ['jf', 'http://s', 'u1'] as const;
const KINDS = [
  'resume',
  'next-up',
  'item',
  'episodes',
  'seasons',
  'history',
  'own-history',
  'upcoming',
  'own-total',
  'head',
  'items',
  'adjacent-episodes',
  'views',
  'genres',
  'similar',
  'playback-info',
  'segments',
];

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: false } },
  });
  const spies: Record<string, Mock<() => Promise<string>>> = {};
  for (const kind of KINDS) spies[kind] = vi.fn(async () => kind);
  return { client, spies };
}

/** Active queries have an observer, which is what makes invalidation refetch. */
async function mount() {
  const { client, spies } = setup();
  const { QueryObserver } = await import('@tanstack/react-query');
  const subs = KINDS.map((kind) => {
    const o = new QueryObserver(client, {
      queryKey: [...KEY, kind],
      queryFn: spies[kind],
    });
    return o.subscribe(() => {});
  });
  await vi.waitFor(() => {
    for (const kind of KINDS) expect(spies[kind]).toHaveBeenCalledTimes(1);
  });
  for (const kind of KINDS) spies[kind].mockClear();
  return { client, spies, subs };
}

const invalidated = (client: QueryClient, kind: string) =>
  client.getQueryState([...KEY, kind])!.isInvalidated;

describe('watch state refreshes', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });
  afterEach(() => vi.useRealTimers());

  it('refetches position queries once and only marks the rest', async () => {
    const { client, spies } = await mount();
    await refreshAfterPlayback(client, KEY);
    for (const kind of [
      'resume',
      'next-up',
      'item',
      'episodes',
      'seasons',
      'history',
      'own-history',
      'upcoming',
      'own-total',
    ])
      expect(spies[kind], kind).toHaveBeenCalledTimes(1);
    for (const kind of ['views', 'genres', 'similar']) {
      expect(spies[kind], kind).not.toHaveBeenCalled();
      expect(invalidated(client, kind), kind).toBe(true);
    }
    for (const kind of ['playback-info', 'segments']) {
      expect(spies[kind], kind).not.toHaveBeenCalled();
      expect(invalidated(client, kind), kind).toBe(false);
    }
  });

  it('coalesces refreshes fired within a second', async () => {
    const { client, spies } = await mount();
    await refreshAfterPlayback(client, KEY);
    await refreshAfterPlayback(client, KEY);
    expect(spies.resume).toHaveBeenCalledTimes(1);
    vi.setSystemTime(Date.now() + COALESCE_MS + 1);
    await refreshAfterPlayback(client, KEY);
    expect(spies.resume).toHaveBeenCalledTimes(2);
  });

  it('drops a push right after a playback refresh, not later', async () => {
    const { client, spies } = await mount();
    await refreshAfterPlayback(client, KEY);
    spies.resume.mockClear();
    spies.views.mockClear();
    await refreshPushed(client, KEY);
    expect(spies.resume).not.toHaveBeenCalled();
    expect(spies.views).not.toHaveBeenCalled();
    vi.setSystemTime(Date.now() + PUSH_AFTER_PLAYBACK_MS + 1);
    await refreshPushed(client, KEY);
    expect(spies.resume).toHaveBeenCalledTimes(1);
    expect(spies.views).toHaveBeenCalledTimes(1);
    expect(spies['playback-info']).not.toHaveBeenCalled();
  });

  it('does not coalesce refreshes for another server or user', async () => {
    const { client, spies } = await mount();
    await refreshAfterPlayback(client, ['jf', 'http://other', 'u2']);
    await refreshAfterPlayback(client, KEY);
    expect(spies.resume).toHaveBeenCalledTimes(1); // mili: the other key's refresh did not swallow this one
  });

  it('refreshes a push from another device when no playback just ended', async () => {
    const { client, spies } = await mount();
    await refreshPushed(client, KEY);
    expect(spies.genres).toHaveBeenCalledTimes(1);
    expect(spies.segments).not.toHaveBeenCalled();
  });
});
