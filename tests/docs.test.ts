import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { presets } from '../site/presets.js'

it('shows the same code in the README and in the live editor', () => {
  const readme = readFileSync('README.md', 'utf8').replaceAll('\r\n', '\n')
  expect(readme).toContain(`\`\`\`js\n${presets[0].code}\n\`\`\``)
})
