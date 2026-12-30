import { readdirSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { build, type Rolldown } from 'vite'
import { describe, expect, it } from 'vitest'

const source = resolve('src')
const files = readdirSync(source, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.ts'))
  .map((file) => resolve(source, file))

describe('the library does not depend on any data source', () => {
  it('imports nothing from outside src/', () => {
    expect(files.length).toBeGreaterThan(5)
    for (const file of files) {
      const imports = readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)
      for (const [, target] of imports) {
        expect(target, `${file} imports a package`).toMatch(/^\./)
        const path = relative(source, resolve(dirname(file), target))
        expect(path.startsWith('..'), `${file} imports ${target}`).toBe(false)
      }
    }
  })

  it('is built into one small file that knows no solver or mesh format', async () => {
    const result = (await build({
      configFile: 'vite.lib.config.ts',
      logLevel: 'silent',
      build: { write: false },
    })) as Rolldown.RolldownOutput[]
    const chunks = result[0].output.filter((file) => file.type === 'chunk')
    expect(chunks).toHaveLength(1)
    const [{ code, imports, exports }] = chunks
    expect(imports).toEqual([])
    expect(code).not.toMatch(/feascript|gmsh|mesh/i)
    expect(exports).toEqual(expect.arrayContaining(['createFlowAnimation', 'createVortexStreet']))
    // Websites load this file at runtime, so it must stay small
    expect(code.length).toBeLessThan(20_000)
  })
})
