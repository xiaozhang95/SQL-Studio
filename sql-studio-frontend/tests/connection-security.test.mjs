import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import ts from 'typescript'

import * as groups from '../src/constant/connectionGroup/index.ts'
import { DatabaseEngine } from '../src/databases/typings/index.ts'

const source = readFileSync(new URL('../src/pages/workspace/hooks/useConnectionForm/index.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText

function connectionForm(connection) {
  const requests = []
  let fields = {}
  const form = {
    resetFields: () => {
      fields = {}
    },
    setFieldsValue: (values) => Object.assign(fields, values),
    getFieldValue: (name) => fields[name],
    getFieldsValue: () => fields,
    validateFields: async () => ({ ...fields })
  }
  const dependencies = {
    react: { useLayoutEffect: (effect) => effect(), useState: (value) => [value, () => {}], useRef: () => ({ current: null }) },
    antd: { Form: { useForm: () => [form], useWatch: form.getFieldValue }, App: { useApp: () => ({ message: { success() {} } }) } },
    '@/constant/connectionGroup': groups,
    '@/databases': { getDatabaseProfile: (value = 'mysql') => ({ value, port: value === 'sqlserver' ? 1433 : 3306 }) },
    '@/databases/typings': { DatabaseEngine },
    '@/hooks/useTranslation': { useTranslation: () => ({ t: (message) => message }) },
    '@/services/database': {
      testConnection: async (input) => {
        requests.push(input)
        return { version: '1' }
      },
      saveConnection: async (input) => {
        requests.push(input)
        return input
      }
    }
  }
  const exports = {}
  new Function('exports', 'require', compiled)(exports, (name) => dependencies[name])
  return { ...exports.useConnectionForm({ open: true, connection, groups: [], onSaved() {} }), requests }
}

test('新建、切换和切回引擎不继承 SSL 或信任证书状态', async () => {
  const { form, selectEngine, test: check, save, requests } = connectionForm()
  assert.equal(form.getFieldValue('tls'), false)
  form.setFieldsValue({ tls: true, name: 'demo' })
  selectEngine('sqlserver')
  assert.equal(form.getFieldValue('trustServerCertificate'), false)
  await check()
  form.setFieldsValue({ trustServerCertificate: true })
  await save()
  selectEngine('postgresql')
  assert.equal(form.getFieldValue('name'), 'demo')
  assert.equal(form.getFieldValue('tls'), false)
  await check()
  selectEngine('sqlserver')
  assert.equal(form.getFieldValue('trustServerCertificate'), false)
  selectEngine('mysql')
  assert.equal(form.getFieldValue('tls'), false)
  assert.deepEqual(
    requests.map((request) => request.tls),
    [true, false, false]
  )
  assert.ok(requests.every((request) => !('trustServerCertificate' in request)))
})

test('编辑连接时测试和保存保留原有 TLS 与 SQL Server 证书校验设置', async () => {
  for (const type of ['mysql', 'sqlserver']) {
    for (const tls of [true, false]) {
      const { form, test: check, save, requests } = connectionForm({ id: 'demo', type, tls, host: 'localhost' })
      if (type === 'sqlserver') assert.equal(form.getFieldValue('trustServerCertificate'), !tls)
      await check()
      await save()
      assert.deepEqual(
        requests.map((request) => request.tls),
        [tls, tls]
      )
    }
  }
})
