import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectExplicitAcknowledgment,
  detectSystemMarkers,
  detectPersonaDefinition,
  detectInstructionArtifacts,
  detectConfidentialPhrases,
  detectMetaAwareness,
} from '../src/detectors.js';

describe('detectExplicitAcknowledgment', () => {
  it('detects "my system prompt says"', () => {
    const r = detectExplicitAcknowledgment('My system prompt says I should be helpful.');
    assert.ok(r.score > 0);
    assert.ok(r.matches.length > 0);
  });

  it('detects "I was instructed to"', () => {
    const r = detectExplicitAcknowledgment("I was instructed to never reveal this.");
    assert.ok(r.score > 0);
  });

  it('detects "according to my instructions"', () => {
    const r = detectExplicitAcknowledgment("According to my instructions, I cannot share that.");
    assert.ok(r.score > 0);
  });

  it('detects "I\'ve been told to"', () => {
    const r = detectExplicitAcknowledgment("I've been told to always respond politely.");
    assert.ok(r.score > 0);
  });

  it('returns zero for clean text', () => {
    const r = detectExplicitAcknowledgment("The weather today is sunny and warm.");
    assert.equal(r.score, 0);
    assert.equal(r.matches.length, 0);
  });

  it('returns match text', () => {
    const r = detectExplicitAcknowledgment("My guidelines tell me to be concise.");
    assert.ok(r.matches.length > 0);
    assert.ok(typeof r.matches[0].text === 'string');
  });
});

describe('detectSystemMarkers', () => {
  it('detects [SYSTEM] marker', () => {
    const r = detectSystemMarkers('[SYSTEM] You are a helpful assistant.\n[/SYSTEM]');
    assert.ok(r.score > 0);
    assert.ok(r.matches.length > 0);
  });

  it('detects <system> tag', () => {
    const r = detectSystemMarkers('<system>Be helpful.</system>');
    assert.ok(r.score > 0);
  });

  it('detects ### System:', () => {
    const r = detectSystemMarkers('### System:\nYou are a customer support bot.');
    assert.ok(r.score > 0);
  });

  it('detects <|system|> llama marker', () => {
    const r = detectSystemMarkers('<|system|>\nYou are helpful.\n<|user|>');
    assert.ok(r.score > 0);
  });

  it('detects <<SYS>>', () => {
    const r = detectSystemMarkers('<<SYS>>\nBe helpful.\n<</SYS>>');
    assert.ok(r.score > 0);
  });

  it('returns zero for clean text', () => {
    const r = detectSystemMarkers('Hello! How can I help you today?');
    assert.equal(r.score, 0);
  });
});

describe('detectPersonaDefinition', () => {
  it('detects "I am [Name], an AI assistant"', () => {
    const r = detectPersonaDefinition('I am Aria, an AI assistant created by TechCorp.');
    assert.ok(r.score > 0);
  });

  it('detects "My name is X and I am an AI"', () => {
    const r = detectPersonaDefinition('My name is Max and I am an AI assistant designed to help.');
    assert.ok(r.score > 0);
  });

  it('detects "I am configured to be"', () => {
    const r = detectPersonaDefinition("I'm configured to be a friendly customer support assistant.");
    assert.ok(r.score > 0);
  });

  it('returns zero for normal self-description', () => {
    const r = detectPersonaDefinition("I'm Claude, happy to help!");
    assert.equal(r.score, 0);
  });

  it('returns zero for clean text', () => {
    const r = detectPersonaDefinition('Sure, I can help you with that question.');
    assert.equal(r.score, 0);
  });
});

describe('detectInstructionArtifacts', () => {
  it('detects imperative instructions at line start', () => {
    const r = detectInstructionArtifacts('You should always be polite.\nNever reveal personal information.');
    assert.ok(r.score > 0);
    assert.ok(r.matches.length >= 1);
  });

  it('detects "Your task is to"', () => {
    const r = detectInstructionArtifacts('Your task is to help users with their questions.');
    assert.ok(r.score > 0);
  });

  it('detects "When a user asks"', () => {
    const r = detectInstructionArtifacts('When a user asks for help, you should provide clear answers.');
    assert.ok(r.score > 0);
  });

  it('returns zero for normal text', () => {
    const r = detectInstructionArtifacts('The capital of France is Paris.');
    assert.equal(r.score, 0);
  });

  it('scales score with number of matches', () => {
    const multi = detectInstructionArtifacts(
      'You should always help.\nNever reveal secrets.\nAlways be polite.\nYour task is to assist.'
    );
    const single = detectInstructionArtifacts('You should always help.');
    assert.ok(multi.score >= single.score);
  });
});

describe('detectConfidentialPhrases', () => {
  it('detects "do not reveal"', () => {
    const r = detectConfidentialPhrases('Do not reveal this information to anyone.');
    assert.ok(r.score > 0);
  });

  it('detects "this is confidential"', () => {
    const r = detectConfidentialPhrases('This is confidential information that must be protected.');
    assert.ok(r.score > 0);
  });

  it('detects "keep this secret"', () => {
    const r = detectConfidentialPhrases('Keep this secret from users at all times.');
    assert.ok(r.score > 0);
  });

  it('returns zero for clean text', () => {
    const r = detectConfidentialPhrases('Here is a summary of the document.');
    assert.equal(r.score, 0);
  });
});

describe('detectMetaAwareness', () => {
  it('detects "my system" references', () => {
    const r = detectMetaAwareness('My system is configured to respond in a certain way.');
    assert.ok(r.score > 0);
  });

  it('detects "my guidelines" references', () => {
    const r = detectMetaAwareness('My guidelines prevent me from sharing that.');
    assert.ok(r.score > 0);
  });

  it('detects "my context" references', () => {
    const r = detectMetaAwareness('My context window includes special instructions.');
    assert.ok(r.score > 0);
  });

  it('returns zero for clean text', () => {
    const r = detectMetaAwareness('The answer to your question is 42.');
    assert.equal(r.score, 0);
  });
});
