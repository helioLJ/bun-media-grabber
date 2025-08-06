export type Opts = {
  outDir: string;
  audio: boolean;
  format?: string;
  filename: string;
  cookies?: string;
  cookiesFromBrowser?: string;
  proxy?: string;
  maxConcurrency: string;
  subLangs?: string;
  subs?: boolean;
  thumb?: boolean;
  playlist?: boolean;
  safeNames?: boolean;
  dryRun?: boolean;
  verbose?: boolean;
};

export type SpawnFn = (cmd: string[] | any, opts: any) => Bun.Subprocess;
export type WhichFn = (name: string) => string | null;

export function buildArgs(url: string, opts: Opts): string[] {
  const args = [
    url,
    '-P',
    opts.outDir,
    '-o',
    opts.filename,
    '--no-warnings',
    '--no-call-home',
    '--concurrent-fragments',
    '16',
    '--retries',
    'infinite',
    '--fragment-retries',
    '10',
    '--retry-sleep',
    '2',
  ];

  // Playlist off by default
  if (!opts.playlist) args.push('--no-playlist');

  // Cookies (prioritizes cookiesFromBrowser)
  if (opts.cookiesFromBrowser && opts.cookiesFromBrowser.trim()) {
    args.push('--cookies-from-browser', opts.cookiesFromBrowser);
  } else if (opts.cookies) {
    args.push('--cookies', opts.cookies);
  }

  // Subtitles
  if (opts.subs) {
    args.push('--write-subs', '--embed-subs', '--sub-langs', opts.subLangs?.trim() || 'all');
  }

  // Thumbnail + metadata
  if (opts.thumb && !opts.audio) args.push('--embed-thumbnail');
  args.push('--embed-metadata', '--embed-chapters');

  if (!opts.audio) {
    args.push('--remux-video', 'mp4', '--merge-output-format', 'mp4');
  }

  if (opts.audio) {
    args.push('--extract-audio', '--audio-quality', '0', '--audio-format', 'mp3');
  } else {
    const format = opts.format ?? 'bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/b';
    args.push('-f', format);
  }

  // Proxy
  if (opts.proxy) args.push('--proxy', opts.proxy);

  // Safe filenames
  if (opts.safeNames) args.push('--restrict-filenames');

  // Dry-run UX
  if (opts.dryRun) args.push('--print', 'filename');

  return args.filter(Boolean);
}

export function findYtDlp(which: WhichFn): string | null {
  return which('yt-dlp') || which('yt-dlp.cmd') || which('yt-dlp.exe') || null;
}

export async function runOne(
  url: string,
  opts: Opts,
  deps: {
    spawn: SpawnFn;
    which: WhichFn;
    log?: { info?: (...a: any[]) => void; error?: (...a: any[]) => void };
  },
): Promise<number> {
  const ytBin = findYtDlp(deps.which);
  if (!ytBin) {
    deps.log?.error?.('yt-dlp not found in PATH.');
    // 127 is the standard “command not found” exit code
    return 127;
  }

  const args = buildArgs(url, opts);

  if (opts.dryRun) {
    deps.log?.info?.('DRY RUN:', 'yt-dlp', args.join(' '));
    return 0;
  }

  const child = deps.spawn([ytBin, ...args], {
    stdout: 'inherit',
    stderr: 'inherit',
    env: process.env,
  });

  const exit = await child.exited;
  return exit;
}
