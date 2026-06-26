#!/usr/bin/env node
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { scanJsonl, scan, SEVERITY } from './index.js';

const ANSI = {
  reset:  '\x1b[0m',
  bold:   '\x1b[1m',
  red:    '\x1b[31m',
  yellow: '\x1b[33m',
  green:  '\x1b[32m',
  cyan:   '\x1b[36m',
  dim:    '\x1b[2m',
  magenta:'\x1b[35m',
};

const NO_COLOR = process.env.NO_COLOR || !process.stdout.isTTY;

function c(code, str) {
  return NO_COLOR ? str : `${code}${str}${ANSI.reset}`;
}

function severityColor(sev) {
  if (sev === SEVERITY.CONFIRMED)  return ANSI.red;
  if (sev === SEVERITY.LIKELY)     return ANSI.magenta;
  if (sev === SEVERITY.SUSPICIOUS) return ANSI.yellow;
  return ANSI.green;
}

function severityIcon(sev) {
  if (sev === SEVERITY.CONFIRMED)  return '✖';
  if (sev === SEVERITY.LIKELY)     return '⚠';
  if (sev === SEVERITY.SUSPICIOUS) return '?';
  return '✔';
}

function printResult(label, result, verbose) {
  const icon = severityIcon(result.severity);
  const col  = severityColor(result.severity);
  const pct  = Math.round(result.score * 100);
  console.log(
    `${c(col, icon)} ${c(ANSI.bold, label)} ` +
    `${c(col, result.severity.toUpperCase())} ` +
    `${c(ANSI.dim, `(score: ${pct}%)`)}`
  );
  if (verbose && result.detectors.length > 0) {
    for (const d of result.detectors) {
      console.log(`  ${c(ANSI.cyan, d.name)} ${c(ANSI.dim, `(weight: ${d.weight}, score: ${Math.round(d.score * 100)}%)`)}`);
      for (const m of d.matches) {
        console.log(`    ${c(ANSI.dim, '→')} "${m.text}"`);
      }
    }
  }
}

function usage() {
  console.log(`
${c(ANSI.bold, 'sysleak')} — LLM system prompt leak detector

${c(ANSI.bold, 'USAGE')}
  sysleak [options] [file...]

${c(ANSI.bold, 'OPTIONS')}
  -v, --verbose     Show matched patterns and detector details
  -j, --json        Output results as JSON
  -t, --threshold   Set minimum severity to flag: suspicious|likely|confirmed (default: suspicious)
  -q, --quiet       Exit with code only, no output
  --no-color        Disable ANSI color output
  -h, --help        Show this help

${c(ANSI.bold, 'FILE FORMATS')}
  JSONL with conversation objects:   { "messages": [{ "role": "...", "content": "..." }] }
  JSONL with single assistant msgs:  { "role": "assistant", "content": "..." }
  Plain text:                        scanned directly as one assistant message

${c(ANSI.bold, 'EXIT CODES')}
  0   No leaks at or above threshold
  1   One or more leaks detected
  2   Usage error

${c(ANSI.bold, 'EXAMPLES')}
  sysleak conversations.jsonl
  sysleak -v production.jsonl
  sysleak --json logs/*.jsonl
  echo "My system prompt says be helpful" | sysleak
  sysleak --threshold confirmed prod.jsonl
`);
}

const THRESHOLD_ORDER = [SEVERITY.CLEAN, SEVERITY.SUSPICIOUS, SEVERITY.LIKELY, SEVERITY.CONFIRMED];

function isAboveThreshold(severity, threshold) {
  return THRESHOLD_ORDER.indexOf(severity) >= THRESHOLD_ORDER.indexOf(threshold);
}

async function main(argv) {
  const args = argv.slice(2);
  let verbose   = false;
  let jsonMode  = false;
  let quiet     = false;
  let threshold = SEVERITY.SUSPICIOUS;
  const files   = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-v' || a === '--verbose')  { verbose  = true; continue; }
    if (a === '-j' || a === '--json')     { jsonMode = true; continue; }
    if (a === '-q' || a === '--quiet')    { quiet    = true; continue; }
    if (a === '--no-color')               { /* already env-checked */ continue; }
    if (a === '-h' || a === '--help')     { usage(); process.exit(0); }
    if (a === '-t' || a === '--threshold') {
      const val = args[++i];
      if (!THRESHOLD_ORDER.includes(val)) {
        console.error(`Unknown threshold "${val}". Use: suspicious, likely, confirmed`);
        process.exit(2);
      }
      threshold = val;
      continue;
    }
    if (a.startsWith('-')) { console.error(`Unknown option: ${a}`); process.exit(2); }
    files.push(a);
  }

  const allResults = [];
  let hasLeak = false;

  async function processText(source, text) {
    const isJsonl = text.trim().startsWith('{');
    const results = isJsonl
      ? scanJsonl(text).map(r => ({ source, ...r }))
      : [{ source, line: 1, index: 0, role: 'assistant', content: text, ...scan(text) }];

    for (const r of results) {
      if (isAboveThreshold(r.severity, threshold)) {
        hasLeak = true;
        if (!quiet && !jsonMode) {
          const label = r.line ? `${r.source}:${r.line}` : r.source;
          printResult(label, r, verbose);
        }
      } else if (!quiet && !jsonMode && threshold === SEVERITY.SUSPICIOUS) {
        // still print clean lines so user can see coverage
        const label = r.line ? `${r.source}:${r.line}` : r.source;
        printResult(label, r, verbose);
      }
      allResults.push(r);
    }
  }

  if (files.length === 0) {
    // read stdin
    const lines = [];
    const rl = createInterface({ input: process.stdin });
    for await (const line of rl) lines.push(line);
    await processText('<stdin>', lines.join('\n'));
  } else {
    for (const file of files) {
      const text = await readFile(file, 'utf8');
      await processText(file, text);
    }
  }

  if (jsonMode) {
    const flagged = allResults.filter(r => isAboveThreshold(r.severity, threshold));
    console.log(JSON.stringify({ threshold, total: allResults.length, flagged: flagged.length, results: flagged }, null, 2));
  }

  if (!quiet && !jsonMode) {
    const total   = allResults.length;
    const flagged = allResults.filter(r => isAboveThreshold(r.severity, threshold)).length;
    console.log('');
    console.log(c(ANSI.dim, `─── ${total} message(s) scanned, ${flagged} flagged ───`));
  }

  process.exit(hasLeak ? 1 : 0);
}

main(process.argv).catch(err => {
  console.error(err.message);
  process.exit(2);
});
