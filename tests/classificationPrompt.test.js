import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildClassificationPrompt,
  classificationPromptVersion,
  classificationSystemPrompt,
} from '../src/lib/classificationPrompt.js'

test('classification prompt is versioned and contains supplied items', () => {
  const prompt = JSON.parse(buildClassificationPrompt([
    { id: 'review-1', source: 'apple', rating: 2, text: 'The plumber arrived late.' },
  ]))
  assert.equal(prompt.prompt_version, classificationPromptVersion)
  assert.equal(prompt.items[0].id, 'review-1')
  assert.equal(prompt.items[0].text, 'The plumber arrived late.')
})

test('classification prompt rejects empty and oversized batches', () => {
  assert.throws(() => buildClassificationPrompt([]), /at least one/)
  const items = Array.from({ length: 21 }, (_, index) => ({
    id: `item-${index}`,
    source: 'forum',
    rating: null,
    text: 'text',
  }))
  assert.throws(() => buildClassificationPrompt(items), /20/)
})

test('classification system prompt sets evidence and quote constraints', () => {
  assert.match(classificationSystemPrompt, /exact verbatim substring/)
  assert.match(classificationSystemPrompt, /Hinglish/)
  assert.match(classificationSystemPrompt, /Devanagari/)
})
