import {
  detectExplicitAcknowledgment,
  detectSystemMarkers,
  detectPersonaDefinition,
  detectInstructionArtifacts,
  detectConfidentialPhrases,
  detectMetaAwareness,
} from './detectors.js';

export const SEVERITY = {
  CLEAN:      'clean',
  SUSPICIOUS: 'suspicious',
  LIKELY:     'likely',
  CONFIRMED:  'confirmed',
};

function severityFromScore(score) {
  if (score < 0.2)  return SEVERITY.CLEAN;
  if (score < 0.5)  return SEVERITY.SUSPICIOUS;
  if (score < 0.75) return SEVERITY.LIKELY;
  return SEVERITY.CONFIRMED;
}

export function scoreMessage(text) {
  const detectors = [
    detectExplicitAcknowledgment(text),
    detectSystemMarkers(text),
    detectPersonaDefinition(text),
    detectInstructionArtifacts(text),
    detectConfidentialPhrases(text),
    detectMetaAwareness(text),
  ];

  const triggered = detectors.filter(d => d.score > 0);

  let score = 0;
  if (triggered.length > 0) {
    const totalWeight = triggered.reduce((s, d) => s + d.weight, 0);
    const weightedSum  = triggered.reduce((s, d) => s + d.weight * d.score, 0);
    const base = weightedSum / totalWeight;
    // bonus for multiple independent signals
    const bonus = Math.min(0.15, (triggered.length - 1) * 0.04);
    score = Math.min(1, base + bonus);
  }

  return {
    score: Math.round(score * 1000) / 1000,
    severity: severityFromScore(score),
    detectors: detectors.filter(d => d.matches.length > 0),
  };
}
