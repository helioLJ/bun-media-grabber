import { describe, it, expect, setDefaultTimeout } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { assertOutput } from './utils/assertOutput';

setDefaultTimeout(30000); // 30s

const hasBin = (name: string) => !!Bun.which(name);

async function makeTempDir(prefix = 'media-grabber-e2e-') {
  const tmp = await mkdtemp(path.join(os.tmpdir(), prefix));
  return tmp;
}

async function runCli(args: string[]) {
  const child = Bun.spawn(['bun', 'run', 'src/cli.ts', ...args], {
    stdout: 'pipe',
    stderr: 'pipe',
    env: process.env,
  });

  const out = await new Response(child.stdout).text();
  const err = await new Response(child.stderr).text();
  const code = await child.exited;
  return { code, out, err };
}

describe('E2E: media-grabber CLI', () => {
  const YT = process.env.E2E_URL_YT || 'https://www.youtube.com/watch?v=huZWBaA5Re4';
  const TW = process.env.E2E_URL_TW || 'https://x.com/MadsPosting/status/1950293026829414479';
  const SC = process.env.E2E_URL_SC || 'https://soundcloud.com/illound/cyberpunk-i-really-want-to';

  it('YouTube: download MP4 video (compatible format) and finish with code 0', async () => {
    if (!hasBin('yt-dlp') || !hasBin('ffmpeg')) {
      return expect(true).toBe(true); // skip
    }
    if (!YT) {
      return expect(true).toBe(true); // skip if didn't inform URL
    }

    const outDir = await makeTempDir();
    try {
      // force small/compatible formats to E2E be quick
      const format = 'bv*[ext=mp4][height<=360]+ba[ext=m4a]/b[ext=mp4][height<=360]/b';
      const { code } = await runCli(['--out-dir', outDir, '-F', format, YT]);

      expect(code).toBe(0);
      // must have generated a MP4 in the output
      await assertOutput(outDir, ['.mp4']);
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  });

  it('YouTube: audio-only mode (MP3) and finish with code 0', async () => {
    if (!hasBin('yt-dlp') || !hasBin('ffmpeg')) {
      return expect(true).toBe(true);
    }
    if (!YT) {
      return expect(true).toBe(true);
    }

    const outDir = await makeTempDir();
    try {
      const { code } = await runCli(['--out-dir', outDir, '--audio', YT]);
      expect(code).toBe(0);
      await assertOutput(outDir, ['.mp3', '.m4a']);
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  });

  it('X/Twitter (optional): download MP4 and finisi with code 0', async () => {
    if (!hasBin('yt-dlp') || !hasBin('ffmpeg') || !TW) {
      return expect(true).toBe(true);
    }
    const outDir = await makeTempDir();
    try {
      const format = 'bv*[ext=mp4][height<=360]+ba[ext=m4a]/b[ext=mp4]/b';
      const { code } = await runCli(['--out-dir', outDir, '-F', format, TW]);
      expect(code).toBe(0);
      await assertOutput(outDir, ['.mp4']);
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  });

  it('SoundCloud (optional): download MP# and finish with code 0', async () => {
    if (!hasBin('yt-dlp') || !hasBin('ffmpeg') || !SC) {
      return expect(true).toBe(true);
    }
    const outDir = await makeTempDir();
    try {
      // in SC only --audio flag is more adequate
      const { code } = await runCli(['--out-dir', outDir, '--audio', SC]);
      expect(code).toBe(0);
      await assertOutput(outDir, ['.mp3', '.m4a']);
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  });
});
