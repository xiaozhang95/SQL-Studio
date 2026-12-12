import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import ts from 'typescript'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

const walk = (directory) =>
  fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
const frontend = path.join(root, 'sql-studio-frontend/src')

test('模块入口、README、样式归属和文档链接保持有效', () => {
  const failures = []
  for (const file of walk(frontend).filter((file) => /\.(?:scss|css)$/.test(file))) {
    if (path.relative(frontend, file) === 'app.scss') continue
    const source = fs
      .readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/[^\n]*/g, '')
    if (/\.ant-|\.anticon\b|\[\s*class[^\]\n]*ant-/.test(source)) failures.push('Ant Design 原生样式覆盖只能放在 app.scss: ' + path.relative(frontend, file))
  }
  for (const file of walk(frontend).filter((file) => /\.tsx?$/.test(file))) {
    const relative = path.relative(frontend, file).replaceAll('\\', '/')
    if (relative === 'App.tsx' || relative === 'main.tsx') continue
    if (!/^index\.tsx?$/.test(path.basename(file))) failures.push('模块入口必须为 index.ts(x): ' + relative)
    if (!fs.existsSync(path.join(path.dirname(file), 'README.md'))) failures.push('缺少模块 README: ' + relative)
  }
  const bases = ['docs', 'sql-studio-frontend/src', 'sql-studio-backend/internal', 'sql-studio-backend/tests', '.agents/skills']
  const markdown = [
    path.join(root, 'AGENTS.md'),
    path.join(root, 'README.md'),
    path.join(root, 'sql-studio-frontend/README.md'),
    path.join(root, 'sql-studio-backend/README.md'),
    ...bases.filter((base) => fs.existsSync(path.join(root, base))).flatMap((base) => walk(path.join(root, base)).filter((file) => file.endsWith('.md')))
  ]
  for (const file of markdown) {
    // 只审计实际 Markdown 链接，不把代码示例里的语法当成本地文件。
    const source = fs.readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '')
    for (const match of source.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
      const target = match[1].trim().replace(/^<|>$/g, '').split('#')[0]
      if (!target || /^(?:[a-z]+:|\/)/i.test(target)) continue
      const local = path.resolve(path.dirname(file), decodeURIComponent(target))
      if (!fs.existsSync(local)) failures.push('失效文档链接: ' + path.relative(root, file) + ' -> ' + target)
    }
  }
  assert.deepEqual(failures, [], failures.join('\n'))
})

test('业务表单、标准控件和图标按钮遵守共享外观规范', () => {
  const failures = []
  const standardControls = new Set(['Button', 'Input', 'Input.Password', 'Input.Search', 'InputNumber', 'Select', 'DatePicker', 'TimePicker', 'Table', 'Tabs', 'Pagination', 'Steps'])
  for (const file of walk(frontend).filter((file) => file.endsWith('.tsx'))) {
    const relative = path.relative(frontend, file).replaceAll('\\', '/')
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX)
    function visit(node) {
      if (ts.isImportDeclaration(node) && node.moduleSpecifier.text === 'antd' && relative !== 'components/switch/index.tsx') {
        const bindings = node.importClause?.namedBindings
        if (bindings && ts.isNamedImports(bindings) && bindings.elements.some((item) => (item.propertyName ?? item.name).text === 'Switch')) {
          failures.push(relative + ' 应使用共享 Switch')
        }
      }
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const tag = node.tagName.getText(source)
        const props = node.attributes.properties
        const attr = (name) => props.find((p) => ts.isJsxAttribute(p) && p.name.getText(source) === name)
        const value = (name) => {
          const v = attr(name)?.initializer
          return v && ts.isJsxExpression(v) ? v.expression : v
        }
        const report = (reason) => failures.push(relative + ':' + (source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1) + ' ' + reason)
        if (tag === 'Form' && value('component')?.kind !== ts.SyntaxKind.FalseKeyword) {
          const shared = props.some((p) => ts.isJsxSpreadAttribute(p) && ts.isCallExpression(p.expression) && p.expression.expression.getText(source) === 'horizontalForm')
          if (!shared || ['layout', 'labelCol', 'wrapperCol', 'labelAlign', 'labelWrap'].some(attr)) report('业务表单应通过 horizontalForm 统一横向布局')
        }
        const layout = value('layout')
        if (tag === 'Form.Item' && layout && ts.isStringLiteral(layout) && layout.text === 'vertical') report('表单项应沿用横向布局')
        const size = value('size')
        if (standardControls.has(tag) && size && ts.isStringLiteral(size) && size.text !== 'middle') report(tag + ' 应沿用标准尺寸')
        if (tag === 'Button' && ts.isJsxSelfClosingElement(node) && attr('icon') && !attr('aria-label') && !attr('aria-labelledby') && !attr('children') && !props.some(ts.isJsxSpreadAttribute)) {
          report('纯图标按钮缺少可访问名称')
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  assert.deepEqual(failures, [], failures.join('\n'))
})
