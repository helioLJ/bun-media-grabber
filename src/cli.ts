#!/usr/bin/env bun
import { Command } from 'commander';
import { spawn } from 'bun';
import { green, red } from 'kleur/colors';
import pLimit from 'p-limit';
import { runOne as runOneCore, type Opts } from './core';

const program = new Command();

program
  .name('media-grabber')
  .description('Download video/audio from almost any URL using yt-dlp + ffmpeg, wrapped by Bun')
  .argument(
    '<urls...>',
    'One or more URLs (YouTube, X/Twitter, Instagram, TikTok, SoundCloud, etc.)',
  )
  .option('-o, --out-dir <dir>', 'Output directory', 'downloads')
  .option(
    '-A, --audio',
    'Audio-only (extract and convert to best available, typically m4a/mp3)',
    false,
  )
  .option('-F, --format <fmt>', 'yt-dlp format string')
  .option('-f, --filename <template>', 'Output filename template', '%(title).120B [%(id)s].%(ext)s')
  .option('-c, --cookies <path>', 'Cookies file (Netscape format) for private/age-gated content')
  .option(
    '--cookies-from-browser <name>',
    'Use cookies from a browser (chrome|edge|firefox|brave)',
    '',
  )
  .option('-p, --proxy <url>', 'Proxy URL (e.g. socks5://127.0.0.1:9050 or http://127.0.0.1:8888)')
  .option('--max-concurrency <n>', 'Parallel downloads', '2')
  .option('--sub-langs <langs>', 'Subtitles to download (e.g. en.*,pt.*)', '')
  .option('--subs', 'Download & embed subtitles', false)
  .option('--thumb', 'Embed thumbnail (if available)', true)
  .option('--no-thumb', 'Disable embedding thumbnail')
  .option('--playlist', 'Allow playlist extraction', false)
  .option('--safe-names', 'Restrict filenames to ASCII/portable set', false)
  .option('--dry-run', 'Print the yt-dlp command(s) without running', false)
  .option('--verbose', 'Show full yt-dlp output', false)
  .version('2.0.0');

program.parse(process.argv);
const opts = program.opts<Opts>();
const urls: string[] = program.args;

if (!urls.length) {
  console.error(red('No URLs provided.'));
  process.exit(1);
}

async function runOne(url: string): Promise<number> {
  const code = await runOneCore(url, opts, {
    spawn: spawn as any,
    which: (name: string) => Bun.which(name),
    log: { info: console.log, error: console.error },
  });

  if (code === 0) console.log(green(`✔ Finished: ${url}`));
  else console.error(red(`✖ Failed (${code}): ${url}`));
  return code;
}

(async () => {
  const limit = pLimit(Math.max(1, parseInt(opts.maxConcurrency, 10) || 1));
  const results = await Promise.all(urls.map((u) => limit(() => runOne(u))));
  const failed = results.filter((code) => code !== 0).length;
  if (failed > 0) {
    console.error(red(`\n${failed} item(s) failed.`));
    process.exit(1);
  } else {
    console.log(green(`\nAll done.`));
  }
})();
