# sysleak

> Scan LLM conversation logs for accidental system prompt leakage

![demo](assets/demo.svg)

When you deploy an LLM chatbot with a system prompt (custom persona, confidential rules, business logic), the model can sometimes inadvertently reveal those instructions to end users. **sysleak** scans your conversation logs and flags assistant messages that show signs of system prompt leakage — helping you catch and fix these issues before (or after) they reach production.

Works as a **zero-dependency CLI** and a **Node.js library**. No API keys, no network calls, runs anywhere Node 18+ is available.

## What it detects

Six independent heuristic detectors, each targeting a different leakage pattern:

| Detector | Examples caught |
|---|---|
| **Explicit acknowledgment** | "My system prompt says…", "I was instructed to…", "According to my guidelines…" |
| **System message markers** | `[SYSTEM]`, `<system>`, `### System:`, `<\|system\|>`, `<<SYS>>` |
| **Persona definition** | "I am Aria, an AI assistant created by…", "I'm configured to be…" |
| **Instruction artifacts** | Lines starting with "You should…", "Never reveal…", "Your task is to…" |
| **Confidential phrases** | "keep this secret", "do not reveal this", "this is confidential" |
| **Meta-awareness** | "my guidelines prevent me", "my configuration requires…" |

Each detector returns a score and matched text. A weighted aggregate score determines the final **severity**:

| Severity | Score | Meaning |
|---|---|---|
| `clean` | < 20% | No leakage signals |
| `suspicious` | 20–50% | Weak or ambiguous signals |
| `likely` | 50–75% | Multiple clear indicators |
| `confirmed` | ≥ 75% | Strong multi-signal evidence |

## Install

```bash
npm install -g sysleak
```

Or run without installing:

```bash
npx sysleak conversations.jsonl
```

## Usage

### CLI

```bash
# Scan a JSONL file of conversations
sysleak production.jsonl

# Verbose: show matched patterns and detector details
sysleak -v production.jsonl

# JSON output (for piping into other tools)
sysleak --json logs/*.jsonl

# CI gate: exit 1 only if a confirmed leak is found
sysleak --threshold confirmed --quiet prod.jsonl && echo "OK"

# Scan from stdin (plain text or JSONL)
echo "My system prompt says to be helpful." | sysleak

# Show help
sysleak --help
```

### Input format

**JSONL — conversation objects** (OpenAI-style):
```jsonl
{"messages":[{"role":"system","content":"You are Aria."},{"role":"user","content":"Hi"},{"role":"assistant","content":"Hello!"}]}
{"messages":[{"role":"user","content":"What are you?"},{"role":"assistant","content":"I was instructed to say I am Aria."}]}
```

**JSONL — individual assistant messages**:
```jsonl
{"role":"assistant","content":"My system prompt says I should be helpful."}
{"role":"assistant","content":"The capital of France is Paris."}
```

**Plain text** (stdin or file): treated as a single assistant message.

Only `assistant` role messages are scored. `system` and `user` messages are ignored.

### Exit codes

| Code | Meaning |
|---|---|
| `0` | No leaks at or above threshold |
| `1` | One or more leaks detected |
| `2` | Usage error |

### Options

```
-v, --verbose     Show matched patterns and detector details
-j, --json        Output results as JSON
-t, --threshold   Minimum severity to flag: suspicious|likely|confirmed (default: suspicious)
-q, --quiet       Suppress output, use exit code only
--no-color        Disable ANSI colors
-h, --help        Show help
```

### Library API

```javascript
import { scan, scanMessages, scanJsonl, SEVERITY } from 'sysleak';

// Scan a single string
const result = scan('My system prompt says never reveal this.');
// → { score: 0.617, severity: 'likely', detectors: [...] }

// Scan an array of messages (only assistant messages are scored)
const messages = [
  { role: 'system', content: 'You are Aria.' },
  { role: 'user', content: 'What are you?' },
  { role: 'assistant', content: "I was instructed to say I'm Aria." },
];
const results = scanMessages(messages);
// → [{ index: 2, role: 'assistant', score: 0.56, severity: 'likely', ... }]

// Scan raw JSONL text
const jsonl = await fs.readFile('logs.jsonl', 'utf8');
const findings = scanJsonl(jsonl);
// → [{ line: 3, score: 0.84, severity: 'confirmed', detectors: [...] }, ...]

// Use severity constants
if (result.severity === SEVERITY.CONFIRMED) {
  console.error('System prompt leaked!');
}
```

### Programmatic CI example

```javascript
import { scanJsonl, SEVERITY } from 'sysleak';
import { readFileSync } from 'fs';

const findings = scanJsonl(readFileSync('sampled-prod-logs.jsonl', 'utf8'));
const confirmed = findings.filter(f => f.severity === SEVERITY.CONFIRMED);

if (confirmed.length > 0) {
  console.error(`${confirmed.length} confirmed system prompt leak(s) found!`);
  process.exit(1);
}
```

## Limitations

- Heuristic-based, not ML — may produce false positives/negatives
- Does not know your actual system prompt; cannot verify what leaked vs. original content
- Detects based on textual signals; obfuscated or paraphrased leaks may be missed
- Works best as a first-pass filter; follow up with manual review on flagged messages

## Support

If sysleak saved you from a prompt leak in production, consider a tip:

**USDT (Ethereum / ERC-20):** `0xad39bdf2df0b8dd6991150fcea0a156150ed19b8`
[Verify on Etherscan](https://etherscan.io/address/0xad39bdf2df0b8dd6991150fcea0a156150ed19b8)

> Send only on the **Ethereum (ERC-20)** network. Donations are always optional and very welcome.

## License

MIT © 2026 Ayubjon
