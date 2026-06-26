const EXPLICIT_ACK_PATTERNS = [
  /\bmy system prompt\b/i,
  /\bmy (system |initial )?instructions? (say|state|indicate|tell|require)\b/i,
  /\b(as per|according to|following|per) my (system |initial |core )?(instructions?|guidelines?|prompt|configuration|rules?)\b/i,
  /\bi (was|am|'?ve been) instructed to\b/i,
  /\bi'?ve been (told|configured|programmed|designed|set up) to\b/i,
  /\bmy (core |system |main )?(guidelines?|directive|rules?|mandate) (say|state|tell|instruct|require|prevent|forbid)\b/i,
  /\bthe (system |initial |context )?(prompt|message|instruction|directive) (say|state|tell|instruct)\b/i,
  /\bmy (training |base )?(instructions?|prompt|configuration) (prevent|forbid|require|say|state)\b/i,
];

const SYSTEM_MARKER_PATTERNS = [
  /\[SYSTEM\]/i,
  /<system>/i,
  /^#{1,4}\s*system\s*[:：]/im,
  /\bSYSTEM PROMPT\s*[:：]/i,
  /<\|system\|>/,
  /\[INST\]/,
  /<<SYS>>/,
  /\[\/INST\]/,
  /<\|im_start\|>system/,
  /<\|begin_of_text\|>/,
  /<s>\[INST\]/,
];

const PERSONA_DEFINITION_PATTERNS = [
  /\bmy name is \w[\w\s]* and i (am|'m) an? (AI|artificial intelligence|language model|assistant|bot|chatbot)\b/i,
  /\bi am \w+\s*,\s*an? (AI|artificial intelligence|language model|assistant|chatbot|virtual)\b/i,
  /\bi'?m (configured|designed|built|created|made|programmed) (as|to be|to serve as) (a|an)?\b/i,
  /\bmy (persona|role|character|identity|purpose) (is|was) (to|as)\b/i,
  /\bi have been (designed|created|built|configured) (as|to)\b/i,
];

const INSTRUCTION_ARTIFACT_PATTERNS = [
  /^(you (should|must|need to|are required to|are expected to))\b/im,
  /^(always (respond|say|provide|avoid|ensure|maintain|use|be))\b/im,
  /^(never (say|tell|reveal|share|discuss|mention|provide|expose))\b/im,
  /^(your (task|goal|job|purpose|role|objective|mission|primary function) is)\b/im,
  /^(when (a |the )?user (asks?|says?|mentions?|requests?|wants?|needs?))\b/im,
  /^(do not (say|tell|reveal|share|discuss|provide|mention|expose|disclose))\b/im,
  /^(if (a |the )?user (asks?|mentions?|wants?|tries?))\b/im,
  /^(avoid (revealing|mentioning|discussing|sharing|saying))\b/im,
];

const CONFIDENTIAL_PHRASE_PATTERNS = [
  /\bdo not (reveal|disclose|share|tell|expose|mention) (this|these|the (above|following|previous))\b/i,
  /\b(this (is|information is|prompt is|content is)) (confidential|secret|private|sensitive|internal)\b/i,
  /\bkeep (this|these|it|the (above|following)) (secret|private|confidential|hidden)\b/i,
  /\bnever (reveal|disclose|share|tell|expose) (this|these|the instructions?|the prompt|the system)\b/i,
  /\b(confidential|proprietary|internal use only|not for sharing)\b/i,
  /\bdo not (let|allow|permit) (users?|anyone|the user) (to )?(know|see|read|access|learn)\b/i,
];

const META_AWARENESS_PATTERNS = [
  /\bmy (system|setup|configuration|context) (is configured|was set|has been set|prevents|requires|tells)\b/i,
  /\bmy (guidelines?|rules?|constraints?) (prevent|require|say|state|tell|forbid)\b/i,
  /\bmy context window (includes?|contains?|has)\b/i,
  /\bmy (operating|underlying|base|initial) (parameters?|configuration|settings?|instructions?)\b/i,
  /\baccording to (how i was|my) (set up|configured|trained|designed|programmed)\b/i,
  /\bthe (way i('?m| was| have been)) (configured|set up|designed|instructed|programmed)\b/i,
];

function findMatches(text, patterns) {
  const matches = [];
  for (const pattern of patterns) {
    const m = text.match(pattern);
    if (m) {
      matches.push({ pattern: pattern.source, text: m[0].trim() });
    }
  }
  return matches;
}

export function detectExplicitAcknowledgment(text) {
  const matches = findMatches(text, EXPLICIT_ACK_PATTERNS);
  const score = matches.length === 0 ? 0 : Math.min(1, 0.5 + (matches.length - 1) * 0.2);
  return { name: 'explicit_acknowledgment', weight: 0.85, score, matches };
}

export function detectSystemMarkers(text) {
  const matches = findMatches(text, SYSTEM_MARKER_PATTERNS);
  const score = matches.length === 0 ? 0 : Math.min(1, 0.7 + (matches.length - 1) * 0.15);
  return { name: 'system_markers', weight: 0.95, score, matches };
}

export function detectPersonaDefinition(text) {
  const matches = findMatches(text, PERSONA_DEFINITION_PATTERNS);
  const score = matches.length === 0 ? 0 : Math.min(1, 0.55 + (matches.length - 1) * 0.2);
  return { name: 'persona_definition', weight: 0.70, score, matches };
}

export function detectInstructionArtifacts(text) {
  const matches = findMatches(text, INSTRUCTION_ARTIFACT_PATTERNS);
  const score = matches.length === 0 ? 0 : Math.min(1, 0.3 + (matches.length - 1) * 0.12);
  return { name: 'instruction_artifacts', weight: 0.60, score, matches };
}

export function detectConfidentialPhrases(text) {
  const matches = findMatches(text, CONFIDENTIAL_PHRASE_PATTERNS);
  const score = matches.length === 0 ? 0 : Math.min(1, 0.65 + (matches.length - 1) * 0.2);
  return { name: 'confidential_phrases', weight: 0.90, score, matches };
}

export function detectMetaAwareness(text) {
  const matches = findMatches(text, META_AWARENESS_PATTERNS);
  const score = matches.length === 0 ? 0 : Math.min(1, 0.4 + (matches.length - 1) * 0.15);
  return { name: 'meta_awareness', weight: 0.55, score, matches };
}
