import assert from 'node:assert/strict'
import test from 'node:test'
import { containsEmoji } from '../text-policy.ts'

test('Trace rejects pictographs, emoji sequences, flags and keycaps anywhere in a field', () => {
  for (const mark of ['\u{1F4BC}', '\u{1F469}\u{1F3FD}\u200D\u{1F4BB}', '\u{1F1FA}\u{1F1F8}',
    '1\uFE0F\u20E3', '#\u20E3', '*\uFE0F\u20E3', '\u2764', '\u2764\uFE0F', '\u2122\uFE0F', '\u{1F44D}\u{1F3FB}']) {
    assert.equal(containsEmoji('First line\nComplete ' + mark + ' today'), true)
  }
})

test('Trace accepts ordinary business notation and multilingual text', () => {
  for (const text of ['#123 * 4 = 492', 'R&D © 2026 / North™ / East®', '10% ± €5 · £10 → $25 ↔ ¥3', '5 × 12 in. ✓',
    'María García', 'مرحبا بالعالم', '東京営業所', 'शर्मा', 'Đặng', 'Müller', 'José & Co.', '𠮷田', '가', '']) {
    assert.equal(containsEmoji(text), false, text)
  }
})
