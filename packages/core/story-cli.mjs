#!/usr/bin/env node
import { readStory, renderPyramid, validateStory } from './story.mjs'

const usage = 'Usage: slidev-kit story <validate|pyramid> [story.md] [--json (validate only)]'
const [command, ...args] = process.argv.slice(2)
if (command === '--help' || command === '-h') {
  console.log(usage)
} else if (!['validate', 'pyramid'].includes(command) || args.filter(arg => !arg.startsWith('-')).length > 1 || args.some(arg => arg.startsWith('-') && arg !== '--json') || (command === 'pyramid' && args.includes('--json'))) {
  console.error(usage)
  process.exitCode = 1
} else {
  const file = args.find(arg => !arg.startsWith('-')) ?? 'story.md'
  const json = args.includes('--json')
  let result
  let data
  try {
    data = readStory(file).data
    result = validateStory(data)
  } catch (error) {
    result = { valid: false, diagnostics: [{ severity: 'error', code: 'read-story', path: '$', message: error.message }] }
  }
  if (command === 'validate' && json) console.log(JSON.stringify({ file, ...result }, null, 2))
  else if (command === 'pyramid' && result.valid) console.log(renderPyramid(data).trimEnd())
  else {
    for (const item of result.diagnostics) console.error(`${file}:${item.path}: ${item.severity} [${item.code}] ${item.message}`)
    if (result.valid) console.log(`${file}: Story structure is valid`)
  }
  if (!result.valid) process.exitCode = 1
}
