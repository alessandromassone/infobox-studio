import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBattle } from '../src/infoboxes/battle/battleModel.js'
import { starter } from '../src/infoboxes/cardModel.js'
import { readDraftBackup } from '../src/studio/draftBackup.js'

const file = (kind, document) => JSON.stringify({ format: 'infobox-studio-draft', version: 1, kind, document })

test('editable backups preserve all three infobox types, including large inline media', () => {
  const battle = createBattle('okinawa')
  battle.image = 'data:image/png;base64,' + 'a'.repeat(1_100_000)
  for (const [kind, document] of [
    ['battle', battle],
    ['biography', starter('biography')],
    ['election', starter('election')],
  ]) {
    assert.deepEqual(readDraftBackup(file(kind, document)), { kind, document })
  }
})

test('malformed backups do not enter the editor', () => {
  const battle = createBattle()
  assert.throws(() => readDraftBackup(file('battle', { ...battle, sides: [] })), /invalid infobox/)
  assert.throws(() => readDraftBackup(file('battle', { ...battle, image: 'javascript:alert(1)' })), /invalid infobox/)
  assert.throws(() => readDraftBackup(file('election', { ...starter('election'), blocks: [null] })), /invalid infobox/)
})
