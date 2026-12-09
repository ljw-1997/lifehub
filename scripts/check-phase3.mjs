import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import ts from 'typescript'
import { parse, compileScript, compileTemplate } from '@vue/compiler-sfc'

const root = process.cwd()
const sourceRoot = path.join(root, 'src')
const requiredFiles = [
  'src/features/daily/DailyView.vue',
  'src/features/resources/ResourcesView.vue',
  'src/features/finance/FinanceView.vue',
  'src/services/business/business.service.ts',
  'src/utils/money.ts',
  'src/styles/business-modules.css',
]

for (const file of requiredFiles) {
  await stat(path.join(root, file))
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name)
    if (entry.isDirectory()) files.push(...await walk(absolute))
    else if (/\.(vue|ts)$/.test(entry.name)) files.push(absolute)
  }
  return files
}

const files = await walk(sourceRoot)
let scriptCount = 0
for (const file of files) {
  const content = await readFile(file, 'utf8')
  if (file.endsWith('.vue')) {
    const { descriptor, errors } = parse(content, { filename: file })
    assert.equal(errors.length, 0, `${path.relative(root, file)}: SFC parse error`)
    if (descriptor.script || descriptor.scriptSetup) {
      const compiled = compileScript(descriptor, { id: path.relative(root, file).replaceAll('/', '-') })
      const transpiled = ts.transpileModule(compiled.content, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
        reportDiagnostics: true,
      })
      const errors = (transpiled.diagnostics ?? []).filter((item) => item.category === ts.DiagnosticCategory.Error)
      assert.equal(errors.length, 0, `${path.relative(root, file)}: TypeScript syntax error`)
      scriptCount += 1
    }
    if (descriptor.template) {
      const template = compileTemplate({
        source: descriptor.template.content,
        filename: file,
        id: path.relative(root, file).replaceAll('/', '-'),
        compilerOptions: { bindingMetadata: {} },
      })
      assert.equal(template.errors.length, 0, `${path.relative(root, file)}: template compilation error`)
    }
  } else {
    const transpiled = ts.transpileModule(content, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
      reportDiagnostics: true,
    })
    const errors = (transpiled.diagnostics ?? []).filter((item) => item.category === ts.DiagnosticCategory.Error)
    assert.equal(errors.length, 0, `${path.relative(root, file)}: TypeScript syntax error`)
    scriptCount += 1
  }
}

// Run money parsing boundary cases against the exact source module.
const moneySource = await readFile(path.join(sourceRoot, 'utils/money.ts'), 'utf8')
const moneyJs = ts.transpileModule(moneySource, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText
const moneyModule = await import(`data:text/javascript;base64,${Buffer.from(moneyJs).toString('base64')}`)
assert.equal(moneyModule.parseMoneyToMinor('12'), 1200)
assert.equal(moneyModule.parseMoneyToMinor('12.3'), 1230)
assert.equal(moneyModule.parseMoneyToMinor('0.01'), 1)
assert.equal(moneyModule.formatMinorAmount(12345, 'CNY'), '¥123.45')
assert.equal(moneyModule.formatMinorAmount(-50, 'CNY'), '-¥0.50')
assert.equal(moneyModule.formatMinorPlain(1), '0.01')
assert.equal(moneyModule.formatMinorPlain(-1), '-0.01')
assert.equal(moneyModule.formatMinorPlain(999999999999999), '9999999999999.99')
assert.equal(moneyModule.formatMinorAmount(123456789012345678n, 'CNY'), '¥1,234,567,890,123,456.78')
assert.equal(moneyModule.parseMoneyToMinor('9999999999999.99'), 999999999999999)
for (const invalid of ['', '0', '-1', '1.234', '1,2', '01.00', '1e3', '99999999999999.00']) {
  assert.throws(() => moneyModule.parseMoneyToMinor(invalid), undefined, `invalid money should reject: ${invalid}`)
}

const packageJson = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
assert.equal(packageJson.version, '0.3.0')
assert.ok(packageJson.scripts['type-check'])
assert.ok(packageJson.scripts.build.includes('type-check'))

console.log(`Phase 3 static checks passed: ${files.length} source files inspected, ${scriptCount} scripts transpiled, Vue templates compiled, money boundary tests passed.`)
console.log('Note: this check complements but does not replace vue-tsc --noEmit and vite build.')
