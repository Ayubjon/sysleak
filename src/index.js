import { scoreMessage, SEVERITY } from './scorer.js';

export { SEVERITY };

/**
 * Scan a single assistant message text for system prompt leakage.
 * Returns { score, severity, detectors }.
 */
export function scan(text) {
  if (typeof text !== 'string') throw new TypeError('text must be a string');
  return scoreMessage(text);
}

/**
 * Scan an array of chat messages (OpenAI-style objects with role/content).
 * Only assistant messages are scored.
 * Returns an array of { index, role, content, score, severity, detectors }.
 */
export function scanMessages(messages) {
  if (!Array.isArray(messages)) throw new TypeError('messages must be an array');
  const results = [];
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (!msg || msg.role !== 'assistant') continue;
    const text = typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content);
    const result = scoreMessage(text);
    results.push({ index: i, role: msg.role, content: text, ...result });
  }
  return results;
}

/**
 * Parse JSONL text and scan each line as a message or conversation.
 * Each line can be:
 *   - An assistant message object: { role, content }
 *   - A conversation object:       { messages: [...] }
 * Returns flat array of scan results.
 */
export function scanJsonl(jsonlText) {
  if (typeof jsonlText !== 'string') throw new TypeError('jsonlText must be a string');
  const results = [];
  const lines = jsonlText.split('\n').filter(l => l.trim());
  for (let lineNum = 0; lineNum < lines.length; lineNum++) {
    let parsed;
    try {
      parsed = JSON.parse(lines[lineNum]);
    } catch {
      continue;
    }
    if (parsed.messages && Array.isArray(parsed.messages)) {
      const msgs = scanMessages(parsed.messages);
      for (const m of msgs) results.push({ line: lineNum + 1, ...m });
    } else if (parsed.role === 'assistant') {
      const text = typeof parsed.content === 'string' ? parsed.content : JSON.stringify(parsed.content);
      results.push({ line: lineNum + 1, index: 0, role: 'assistant', content: text, ...scoreMessage(text) });
    }
  }
  return results;
}
