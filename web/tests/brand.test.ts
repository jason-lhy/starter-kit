import assert from 'node:assert/strict'
import { test } from 'node:test'
import { contrast, deriveBrand } from '../build/brand.ts'

const READABLE = 4.5
const COLOURS = ['#4f46e5', '#0f766e', '#b91c1c', '#111827', '#7c3aed']

test('white text on a solid button can be read, also while the pointer is on it', () => {
  for (const colour of COLOURS) {
    const { fill, fillHover } = deriveBrand(colour)
    assert.ok(contrast('#ffffff', fill) >= READABLE, colour)
    assert.ok(contrast('#ffffff', fillHover) >= READABLE, colour)
  }
})

test('links can be read on the dark page and on their soft ground', () => {
  for (const colour of COLOURS) {
    const { textOnDark, softOnDark } = deriveBrand(colour)
    assert.ok(contrast(textOnDark, '#141720') >= READABLE, colour)
    assert.ok(contrast(textOnDark, softOnDark) >= READABLE, colour)
  }
})

test('a colour that is too light, or is no colour, is refused with a reason', () => {
  assert.throws(() => deriveBrand('#facc15'), /hard to read/)
  assert.throws(() => deriveBrand('blue'), /must look like/)
})
