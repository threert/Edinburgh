import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { sdkDirectory } from '../tools/sdk.ts'

test('explicit SDKs take priority over the pinned checkouts', () => {
  const previous = process.env
  try {
    process.env = { ...previous, THREERT_DIR: 'my hybrid', THREERT_PATH_DIR: 'my path' }
    assert.equal(sdkDirectory('hybrid', 'explicit SDK'), resolve('explicit SDK'))
    assert.equal(sdkDirectory('hybrid'), resolve('my hybrid'))
    assert.equal(sdkDirectory('path'), resolve('my path'))
  } finally {
    process.env = previous
  }
})
