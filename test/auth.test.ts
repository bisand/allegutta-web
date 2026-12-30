import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

test('every endpoint that changes something requires login', () => {
  const files = globSync('server/api/**/*.{post,put,patch,delete}.ts')
  assert.ok(files.length > 10)
  // A device without a login asks for a code, or logs only itself out
  const allowed = ['server/api/devices/index.post.ts', 'server/api/devices/current.delete.ts']
  const open = files.filter(file => !allowed.includes(file) && !/await get(Required|Personal)Auth\(event\)|^export \{ default \} from/m.test(readFileSync(file, 'utf8')))
  assert.deepEqual(open, [])
})
