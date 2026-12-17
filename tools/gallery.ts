import { capture } from './offscreen.ts'
import { frame, views } from './views.ts'

const only = process.argv.slice(2)
const customTime = only[0] === '--hour'
const hour = customTime ? Number(only.splice(0, 2)[1]) : 12
if (!(hour >= 0 && hour < 24)) throw new RangeError('Expected --hour from 0 up to 24 (exclusive).')
for (const name of only.length ? only : Object.keys(views)) {
  const view = views[name]
  if (!Object.hasOwn(views, name) || !view) throw new Error('Unknown view ' + name)
  const file = customTime ? name + '-' + hour + 'h' : name
  capture({ name: file, size: view[6], frames: 56 }, frame, view, hour)
}
