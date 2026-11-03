import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import ts from 'typescript'
import { assertTokens } from '../../packages/theme/lib/tokens.mjs'

const root = resolve(import.meta.dirname, '../..')
const themeRoot = join(root, 'packages/theme')

async function loadTsDefault(file) {
  const source = readFileSync(file, 'utf8')
  const output = ts.transpileModule(source, {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const url = `data:text/javascript;base64,${Buffer.from(output).toString('base64')}#${encodeURIComponent(file)}`
  return (await import(url)).default
}

function builtinNames() {
  const file = join(themeRoot, 'interface/registry.ts')
  const source = readFileSync(file, 'utf8')
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  for (const statement of ast.statements) {
    if (!ts.isVariableStatement(statement)) continue
    for (const declaration of statement.declarationList.declarations) {
      if (declaration.name.getText(ast) !== 'builtins' || !declaration.initializer || !ts.isObjectLiteralExpression(declaration.initializer)) continue
      return declaration.initializer.properties.map((property) => {
        if (ts.isShorthandPropertyAssignment(property)) return property.name.text
        if (ts.isPropertyAssignment(property)) return property.name.getText(ast).replace(/^['"]|['"]$/g, '')
        throw new Error(`interface/registry.ts builtins: unsupported property ${property.getText(ast)}`)
      })
    }
  }
  throw new Error('interface/registry.ts builtins: object not found')
}

function projectTokenReference(file) {
  const source = readFileSync(file, 'utf8')
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const imports = new Map()
  const declarations = new Map()
  let exported
  for (const statement of ast.statements) {
    if (ts.isImportDeclaration(statement) && statement.importClause?.name && ts.isStringLiteral(statement.moduleSpecifier)) {
      imports.set(statement.importClause.name.text, statement.moduleSpecifier.text)
    }
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name) && declaration.initializer) declarations.set(declaration.name.text, declaration.initializer)
      }
    }
    if (ts.isExportAssignment(statement) && !statement.isExportEquals) exported = statement.expression
  }
  if (ts.isIdentifier(exported)) exported = declarations.get(exported.text)
  if (!exported || !ts.isObjectLiteralExpression(exported)) return undefined
  const property = exported.properties.find((item) => (ts.isShorthandPropertyAssignment(item) || ts.isPropertyAssignment(item)) && item.name.getText(ast).replace(/^['"]|['"]$/g, '') === 'tokens')
  if (!property) return undefined
  const expression = ts.isShorthandPropertyAssignment(property) ? property.name : property.initializer
  if (ts.isIdentifier(expression) && imports.has(expression.text)) {
    let target = resolve(dirname(file), imports.get(expression.text))
    if (!existsSync(target)) target += '.ts'
    return { file: target }
  }
  return { expression: expression.getText(ast), sourceFile: file }
}

async function loadProjectTokens(reference) {
  if (reference.file) return loadTsDefault(reference.file)
  const source = `export default ${reference.expression}`
  const output = ts.transpileModule(source, {
    fileName: reference.sourceFile,
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  }).outputText
  return (await import(`data:text/javascript;base64,${Buffer.from(output).toString('base64')}`)).default
}

const failures = []
const tokensByName = new Map()
const names = builtinNames()
if (names.length !== 7) failures.push(`interface/registry.ts builtins: expected 7 designs, found ${names.length}`)
for (const name of names) {
  try {
    const tokens = await loadTsDefault(join(themeRoot, 'designs', name, 'tokens.ts'))
    assertTokens(tokens, `builtins.${name}.tokens`)
    tokensByName.set(name, tokens)
  } catch (error) {
    failures.push(error.message)
  }
}

const examples = join(root, 'examples')
for (const example of readdirSync(examples, { withFileTypes: true }).filter(entry => entry.isDirectory())) {
  const designs = join(examples, example.name, 'designs')
  if (!existsSync(designs)) continue
  for (const design of readdirSync(designs, { withFileTypes: true }).filter(entry => entry.isDirectory())) {
    const file = join(designs, design.name, 'index.ts')
    if (!existsSync(file)) continue
    try {
      const reference = projectTokenReference(file)
      if (reference) assertTokens(await loadProjectTokens(reference), `${file}.tokens`)
    } catch (error) {
      failures.push(error.message)
    }
  }
}

const palettes = JSON.parse(readFileSync(join(themeRoot, 'designs/palettes.json'), 'utf8'))
const paletteKeys = { accent: 'accent', ink: 'text', muted: 'muted', line: 'line', soft: 'surface', bg: 'background' }
for (const [name, palette] of Object.entries(palettes)) {
  const tokens = tokensByName.get(name)
  if (!tokens) continue
  for (const [paletteKey, colorKey] of Object.entries(paletteKeys)) {
    if (palette[paletteKey] !== tokens.colors[colorKey]) failures.push(`${name}.palette.${paletteKey}: expected ${tokens.colors[colorKey]}, found ${palette[paletteKey]}`)
  }
}

if (failures.length) {
  console.error(failures.map(issue => `- ${issue}`).join('\n'))
  process.exitCode = 1
} else {
  console.log(`Validated DesignTokens for ${names.length} built-in designs and palette consistency.`)
}
