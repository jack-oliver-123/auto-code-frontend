import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import { createServer } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const tests = [
  'tests/browser/app_flow_qa.py',
  'tests/browser/app_card_qa.py',
  'tests/browser/chat_history_qa.py',
  'tests/browser/component_refactor_qa.py',
  'tests/browser/preview_storage_qa.py',
]

function resolvePython() {
  const candidates =
    process.platform === 'win32'
      ? [
          ['py', ['-3.12']],
          ['py', ['-3']],
          ['python', []],
        ]
      : [
          ['python3', []],
          ['python', []],
        ]

  for (const [command, args] of candidates) {
    const result = spawnSync(command, [...args, '--version'], { stdio: 'ignore' })
    if (result.status === 0) return { command, args }
  }

  throw new Error('Python 3 is required to run the browser QA suite')
}

function runTest(python, test, appUrl) {
  return new Promise((resolve, reject) => {
    console.log(`\n[browser] ${test}`)
    const child = spawn(python.command, [...python.args, test], {
      cwd: root,
      env: { ...process.env, APP_URL: appUrl },
      stdio: 'inherit',
    })
    child.on('error', reject)
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`${test} exited with code ${code}`))
    })
  })
}

const server = await createServer({
  root,
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0 },
})

try {
  await server.listen()
  const address = server.httpServer?.address()
  if (!address || typeof address === 'string') throw new Error('Vite did not expose a local port')

  const appUrl = `http://127.0.0.1:${address.port}`
  const python = resolvePython()
  console.log(`[browser] Vite ready at ${appUrl}`)

  for (const test of tests) await runTest(python, test, appUrl)
} finally {
  await server.close()
}
