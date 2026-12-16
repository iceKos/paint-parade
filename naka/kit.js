// Adapted from NAKALITE Game Kit / naka-platform.ts
export class NakaPlatformError extends Error {
    kind;
    status;
    constructor(kind, status, message) {
        super(message);
        this.name = 'NakaPlatformError';
        this.kind = kind;
        this.status = status;
    }
}
const PLAYER_TEXT = {
    invalid_token: 'This launch link expired. Go back and start the match again.',
    bad_key: 'This game server is not set up with a valid key for the platform.',
    not_in_match: 'You are not in this match.',
    match_over: 'This match is already over.',
    not_found: 'The platform does not know this match, or is out of date.',
    not_configured: 'The platform is not set up to launch games yet.',
    unreachable: 'Could not reach the platform.',
    rejected: 'The platform refused this match result.',
    server: 'The platform could not start this match.',
};
export function memoryResultStore() {
    const jobs = new Map();
    return {
        put: async (job) => void jobs.set(job.id, job),
        all: async () => [...jobs.values()],
        remove: async (id) => void jobs.delete(id),
    };
}
const iso = (t) => new Date(t).toISOString();
const RETRYABLE = (status) => status >= 500 || status === 408 || status === 429;
export function createNakaPlatform(opts) {
    const base = opts.apiUrl.replace(/\/+$/, '');
    const fetchFn = opts.fetch ?? fetch;
    const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    const now = opts.now ?? Date.now;
    const store = opts.store ?? memoryResultStore();
    const delays = opts.retryDelaysMs ?? [1000, 3000, 10_000];
    const log = opts.log ?? ((m) => console.log(m));
    async function call(method, path, body) {
        const res = await fetchFn(`${base}${path}`, {
            method, redirect: 'error',
            headers: { authorization: `Bearer ${opts.serverKey}`, 'content-type': 'application/json' },
            signal: AbortSignal.timeout(opts.timeoutMs ?? 10_000),
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
        return { status: res.status, json: await res.json().catch(() => ({})) };
    }
    const fail = (kind, status) => new NakaPlatformError(kind, status, PLAYER_TEXT[kind]);
    async function identify(launchToken) {
        let r;
        try {
            r = await call('POST', '/internal/game-sessions/identify', { token: launchToken });
        }
        catch {
            throw fail('unreachable', 0);
        }
        if (r.status === 200 && r.json?.data)
            return r.json.data;
        log(`[naka] identify answered ${r.status}`);
        if (r.status === 401)
            throw fail(/server key/i.test(String(r.json?.message ?? '')) ? 'bad_key' : 'invalid_token', 401);
        if (r.status === 403)
            throw fail('not_in_match', 403);
        if (r.status === 409)
            throw fail('match_over', 409);
        if (r.status === 404)
            throw fail('not_found', 404);
        if (r.status === 503)
            throw fail('not_configured', 503);
        throw fail('server', r.status);
    }
    async function getSession(sessionId) {
        let r;
        try {
            r = await call('GET', `/internal/game-sessions/${encodeURIComponent(sessionId)}`);
        }
        catch {
            throw fail('unreachable', 0);
        }
        if (r.status === 200 && r.json?.data)
            return r.json.data;
        throw fail(r.status === 401 ? 'bad_key' : r.status === 404 ? 'not_found' : r.status === 503 ? 'not_configured' : 'server', r.status);
    }
    function toBody(result) {
        if (new Date(result.endedAt).getTime() < new Date(result.startedAt).getTime())
            throw new RangeError('endedAt is before startedAt');
        if (result.players.length === 0)
            throw new RangeError('a result needs at least one player');
        const ids = new Set();
        for (const p of result.players) {
            if (!Number.isInteger(p.rank) || p.rank < 1)
                throw new RangeError(`rank of ${p.userId} must be a whole number from 1`);
            if (ids.has(p.userId))
                throw new RangeError(`${p.userId} is listed twice`);
            ids.add(p.userId);
        }
        const seconds = Math.max(0, Math.min(86_400, Math.round((new Date(result.endedAt).getTime() - new Date(result.startedAt).getTime()) / 1000)));
        return {
            players: result.players.map((p) => ({
                userId: p.userId,
                rank: p.rank,
                score: p.score ?? 0,
                ko: p.ko ?? 0,
                xp: p.xp ?? 0,
                revives: p.revives ?? 0,
                hunts: p.hunts ?? 0,
                playtimeSec: Math.max(0, Math.min(86_400, Math.round(p.playtimeSec ?? seconds))),
            })),
            startedAt: iso(result.startedAt),
            endedAt: iso(result.endedAt),
            ...(result.map ? { map: result.map } : {}),
            ...(result.mode ? { mode: result.mode } : {}),
            ...(result.diff ? { diff: result.diff } : {}),
        };
    }
    async function send(sessionId, body) {
        let r;
        try {
            r = await call('POST', `/internal/game-sessions/${encodeURIComponent(sessionId)}/result`, body);
        }
        catch {
            throw fail('unreachable', 0);
        }
        if (r.status === 200 && (!r.json?.status || r.json.data?.sessionId !== sessionId))
            throw fail('server', r.status);
        if (r.status === 200)
            return { delivered: true, queued: false, replayed: !!r.json?.data?.replayed, payouts: r.json?.data?.payouts };
        log(`[naka] result of ${sessionId} answered ${r.status}`);
        if (r.status === 401)
            throw fail('bad_key', 401);
        if (RETRYABLE(r.status))
            throw fail('server', r.status);
        throw new NakaPlatformError('rejected', r.status, PLAYER_TEXT.rejected);
    }
    // Persist before the first request. Concurrent flushes must not race a retry.
    const inFlight = new Set();
    async function deliver(job, waits) {
        if (inFlight.has(job.id)) return { delivered: false, queued: true };
        inFlight.add(job.id);
        try {
            for (let i = 0; ; i++) {
                try {
                    const outcome = await send(job.id, job.body);
                    await store.remove(job.id);
                    return outcome;
                } catch (e) {
                    if (e.kind === 'rejected') {
                        await store.remove(job.id);
                        throw e;
                    }
                    if (e.kind === 'bad_key' || i >= waits.length) {
                        log('[naka] result queued: ' + (e.kind || 'storage'));
                        return { delivered: false, queued: true };
                    }
                    await sleep(waits[i]);
                }
            }
        } finally {
            inFlight.delete(job.id);
        }
    }
    async function reportResult(result) {
        const job = { id: result.sessionId, body: toBody(result), firstTriedAt: now() };
        await store.put(job);
        return deliver(job, delays);
    }
    async function flushPending() {
        let delivered = 0;
        for (const job of await store.all()) {
            try {
                if ((await deliver(job, [])).delivered) delivered++;
            } catch (e) {
                log('[naka] pending result failed: ' + (e.kind || 'storage'));
            }
        }
        return delivered;
    }
    return { identify, getSession, reportResult, flushPending };
}
export function rankByValue(entries, higherIsBetter = true) {
    return entries.map((e) => ({
        userId: e.userId,
        rank: 1 + entries.filter((o) => (higherIsBetter ? o.value > e.value : o.value < e.value)).length,
    }));
}
