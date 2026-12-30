import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

test('every endpoint that changes something requires login', () => {
  const files = globSync('server/api/**/*.{post,put,patch,delete}.ts')
  assert.ok(files.length > 10)
  const open = files.filter(file => !/await getRequiredAuth\(event\)|^export \{ default \} from/m.test(readFileSync(file, 'utf8')))
  assert.deepEqual(open, [])
})
