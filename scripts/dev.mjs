import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { connect } from 'node:net'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const backendDir = join(rootDir, 'backend')
const apiHost = '127.0.0.1'
const apiPort = 3001
const apiStartupTimeoutMs = 60_000
const isWindows = process.platform === 'win32'

const args = process.argv.slice(2)
const apiOnly = args.includes('--api')
const viteArgs = args.filter((arg) => arg !== '--api')

const children = []
let stopping = false

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function packageBin(packageDir, name) {
  const dir = join(packageDir, 'node_modules', name)
  const manifest = join(dir, 'package.json')
  if (!existsSync(manifest)) {
    throw new Error(`${name} is not installed in ${packageDir}. Run npm install in ${rootDir}.`)
  }
  const { bin } = readJson(manifest)
  return join(dir, typeof bin === 'string' ? bin : bin[name])
}

function check(result, label) {
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${label} failed.`)
}

function ensureBackendDeps() {
  const pkg = readJson(join(backendDir, 'package.json'))
  const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
  const missing = names.some(
    (name) => !existsSync(join(backendDir, 'node_modules', name, 'package.json')),
  )
  if (!missing) return

  console.log('Installing backend dependencies...')
  const npmArgs = ['install', '--include=dev']
  const npmCli = process.env.npm_execpath
  const options = { cwd: backendDir, stdio: 'inherit' }
  const result =
    npmCli && /\.[cm]?js$/.test(npmCli)
      ? spawnSync(process.execPath, [npmCli, ...npmArgs], options)
      : spawnSync(`npm ${npmArgs.join(' ')}`, { ...options, shell: true })
  check(result, 'Backend dependency install')
}

function generatePrismaClient() {
  const result = spawnSync(process.execPath, [packageBin(backendDir, 'prisma'), 'generate'], {
    cwd: backendDir,
    stdio: 'inherit',
  })
  check(result, 'prisma generate')
}

function isPortOpen(port) {
  return new Promise((done) => {
    const socket = connect({ host: apiHost, port })
    socket.once('connect', () => {
      socket.destroy()
      done(true)
    })
    socket.once('error', () => done(false))
  })
}

async function isApiHealthy() {
  try {
    const response = await fetch(`http://${apiHost}:${apiPort}/api/health`, {
      signal: AbortSignal.timeout(2_000),
    })
    return response.ok
  } catch {
    return false
  }
}

function killTree(child) {
  if (child.exitCode !== null || child.signalCode !== null || !child.pid) return
  if (isWindows) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    child.kill('SIGTERM')
  }
}

function stop(code, interrupted = false) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  if (interrupted && !isWindows) {
    // The terminal already sent SIGINT to the children. Only signal stragglers.
    setTimeout(() => {
      for (const child of children) killTree(child)
    }, 1_000).unref()
  } else {
    for (const child of children) killTree(child)
  }
  setTimeout(() => {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
    }
    process.exit(code)
  }, 5_000).unref()
}

function start(label, entry, entryArgs, cwd, stdin) {
  const child = spawn(process.execPath, [entry, ...entryArgs], {
    cwd,
    stdio: [stdin, 'inherit', 'inherit'],
  })
  children.push(child)
  child.once('error', (error) => {
    console.error(`${label} could not start: ${error.message}`)
    stop(1)
  })
  child.once('exit', (code) => {
    // Let a pending Ctrl+C signal arrive before treating this as a crash.
    setTimeout(() => {
      if (!stopping) {
        console.error(`${label} stopped.`)
        stop(code || 1)
      }
    }, 100)
  })
  return child
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => stop(0, signal === 'SIGINT'))
}

async function main() {
  const viteEntry = apiOnly ? null : packageBin(rootDir, 'vite')
  ensureBackendDeps()
  generatePrismaClient()

  if (await isPortOpen(apiPort)) {
    throw new Error(`Port ${apiPort} is already in use. Stop the other process and try again.`)
  }
  if (stopping) return

  start('API server', packageBin(backendDir, 'tsx'), ['watch', 'src/index.ts'], backendDir, 'ignore')

  const deadline = Date.now() + apiStartupTimeoutMs
  while (!stopping && !(await isApiHealthy())) {
    if (Date.now() > deadline) {
      throw new Error(`API server did not respond on port ${apiPort}.`)
    }
    await delay(200)
  }
  if (stopping || !viteEntry) return

  start('Vite server', viteEntry, viteArgs, rootDir, 'inherit')
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  stop(1)
})
