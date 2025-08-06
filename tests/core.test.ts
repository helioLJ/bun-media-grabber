import { describe, it, expect } from 'bun:test';
import { buildArgs, runOne, type Opts } from '../src/core';

const baseOpts: Opts = {
  outDir: 'downloads',
  audio: false,
  filename: '%(title).120B [%(id)s].%(ext)s',
  maxConcurrency: '2',
  subs: false,
  thumb: true,
  playlist: false,
  safeNames: false,
  dryRun: false,
  verbose: false,
};

function makeSpawnMock(exitCode = 0) {
  const calls: any[] = [];
  const fn = (cmd: any, opts: any) => {
    calls.push({ cmd, opts });
    return { exited: Promise.resolve(exitCode) };
  };
  return { fn, calls };
}

function whichOk(_: string) {
  return '/usr/bin/yt-dlp';
}

function whichFail(_: string) {
  return null;
}

describe('buildArgs()', () => {
  it('builds basic args for video+audio (default) with safe MP4+M4A format', () => {
    const args = buildArgs('https://example.com/vid', baseOpts);
    expect(args).toContain('--no-playlist');
    expect(args).toContain('-P');
    expect(args).toContain('downloads');
    expect(args).toContain('-o');
    expect(args).toContain('%(title).120B [%(id)s].%(ext)s');
    // default format
    const idx = args.indexOf('-f');
    expect(idx).toBeGreaterThan(-1);
    expect(args[idx + 1]).toBe('bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/b');
    // metadata / thumb
    expect(args).toContain('--embed-metadata');
    expect(args).toContain('--embed-chapters');
    expect(args).toContain('--remux-video');
    expect(args).toContain('mp4');
    expect(args).toContain('--merge-output-format');
  });

  it('respects opts.format when provided', () => {
    const opts = { ...baseOpts, format: 'bestaudio/best' };
    const args = buildArgs('u', opts);
    const i = args.indexOf('-f');
    expect(args[i + 1]).toBe('bestaudio/best');
  });

  it('audio mode uses extract-audio and does not include -f', () => {
    const opts = { ...baseOpts, audio: true };
    const args = buildArgs('u', opts);
    expect(args).toContain('--extract-audio');
    expect(args).toContain('--audio-format');
    expect(args).not.toContain('-f');
  });

  it('prioritizes cookiesFromBrowser over cookies', () => {
    const opts = { ...baseOpts, cookies: 'cookies.txt', cookiesFromBrowser: 'chrome' };
    const args = buildArgs('u', opts);
    const i1 = args.indexOf('--cookies-from-browser');
    expect(i1).toBeGreaterThan(-1);
    expect(args).not.toContain('--cookies');
  });

  it('adds subtitles when --subs is active', () => {
    const opts = { ...baseOpts, subs: true, subLangs: 'pt.*,en.*' };
    const args = buildArgs('u', opts);
    expect(args).toContain('--write-subs');
    expect(args).toContain('--embed-subs');
    const i = args.indexOf('--sub-langs');
    expect(args[i + 1]).toBe('pt.*,en.*');
  });

  it('safe-names restricts filename characters', () => {
    const opts = { ...baseOpts, safeNames: true };
    const args = buildArgs('u', opts);
    expect(args).toContain('--restrict-filenames');
  });

  it('uses proxy when defined', () => {
    const opts = { ...baseOpts, proxy: 'http://127.0.0.1:8888' };
    const args = buildArgs('u', opts);
    const i = args.indexOf('--proxy');
    expect(args[i + 1]).toBe('http://127.0.0.1:8888');
  });

  it('dry-run adds --print filename', () => {
    const opts = { ...baseOpts, dryRun: true };
    const args = buildArgs('u', opts);
    const i = args.indexOf('--print');
    expect(args[i + 1]).toBe('filename');
  });
});

describe('runOne()', () => {
  it('returns 127 when yt-dlp is not in PATH and does not spawn', async () => {
    const { fn: spawnMock, calls } = makeSpawnMock(0);
    const code = await runOne('u', baseOpts, {
      spawn: spawnMock as any,
      which: whichFail,
      log: { error: () => {} },
    });
    expect(code).toBe(127);
    expect(calls.length).toBe(0);
  });

  it('in dry-run does not call spawn and returns 0', async () => {
    const { fn: spawnMock, calls } = makeSpawnMock(0);
    const code = await runOne(
      'u',
      { ...baseOpts, dryRun: true },
      {
        spawn: spawnMock as any,
        which: whichOk,
        log: { info: () => {} },
      },
    );
    expect(code).toBe(0);
    expect(calls.length).toBe(0);
  });

  it('spawns yt-dlp and returns process exit code', async () => {
    const { fn: spawnMock } = makeSpawnMock(0);
    const code = await runOne('u', baseOpts, {
      spawn: spawnMock as any,
      which: whichOk,
    });
    expect(code).toBe(0);
  });

  it('propagates yt-dlp error code', async () => {
    const { fn: spawnMock } = makeSpawnMock(2);
    const code = await runOne('u', baseOpts, {
      spawn: spawnMock as any,
      which: whichOk,
    });
    expect(code).toBe(2);
  });

  it('passes correct args to yt-dlp (sanity check)', async () => {
    const { fn: spawnMock, calls } = makeSpawnMock(0);
    await runOne('https://example.com/v', baseOpts, {
      spawn: spawnMock as any,
      which: whichOk,
    });
    expect(calls.length).toBe(1);
    const { cmd } = calls[0]; // cmd = [ytBin, ...args]
    expect(Array.isArray(cmd)).toBe(true);
    expect(cmd[0]).toMatch(/yt-dlp/);
    expect(cmd).toContain('--no-playlist');
    expect(cmd).toContain('-P');
    expect(cmd).toContain('downloads');
  });
});
