import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { randomBytes } from 'node:crypto'

const root = resolve('.')
const nsisOnly = process.argv.includes('--nsis')
const zipOnly = process.argv.includes('--zip')
const temp = resolve('.cache', `signing-${Date.now()}`)
const pfx = join(temp, 'mc-dev-studio-signing.pfx')
const cer = join(temp, 'MC Dev Studio - Chen_Zhenyan.cer.cer')
mkdirSync(temp, { recursive: true })
const password = randomBytes(24).toString('base64url')

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { cwd: root, env, stdio: 'inherit', windowsHide: true })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command} exited with ${result.status}`)
}
function output(command, args) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8', windowsHide: true })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(result.stderr || `${command} exited with ${result.status}`)
  return result.stdout.trim()
}

let thumbprint = ''
try {
  const powershell = process.env.SystemRoot ? join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe') : 'powershell.exe'
  thumbprint = output(powershell, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(root, 'scripts', 'create-signing-cert.ps1'), '-PfxPath', pfx, '-CerPath', cer, '-Password', password])
  if (!/^[0-9A-F]{40}$/i.test(thumbprint)) throw new Error(`Unexpected certificate thumbprint: ${thumbprint}`)

  const env = { ...process.env, CSC_LINK: pfx, WIN_CSC_LINK: pfx, CSC_KEY_PASSWORD: password, WIN_CSC_KEY_PASSWORD: password }
  const targets = nsisOnly ? ['--win', 'nsis', '--x64'] : zipOnly ? ['--win', 'zip', '--x64'] : ['--win', 'nsis', 'zip', '--x64']
  run(process.execPath, [join(root, 'node_modules', 'electron-builder', 'cli.js'), ...targets], env)

  // Keep the public certificate next to the installers; never keep the private PFX.
  const releaseDir = join(root, 'release')
  const packageVersion = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version
  writeFileSync(join(releaseDir, 'MC Dev Studio - Chen_Zhenyan.cer.cer'), readFileSync(cer))
  const signable = []
  const unpackedExe = join(releaseDir, 'win-unpacked', 'MC Dev Studio.exe')
  if (statSync(unpackedExe).isFile()) signable.push(unpackedExe)
  const setupName = `MC Dev Studio Setup ${packageVersion}.exe`
  const setup = readdirSync(releaseDir).find((name) => name === setupName)
  if (!setup) throw new Error(`Expected installer not found: ${setupName}`)
  signable.push(join(releaseDir, setup))
  const certInfo = output(powershell, ['-NoProfile', '-Command', `(Get-AuthenticodeSignature -FilePath '${signable[0]?.replace(/'/g, "''")}').SignerCertificate.Subject`])
  console.log('CODE_SIGNING: certificate subject =', certInfo)
  console.log('CODE_SIGNING: signed files =', signable.map((file) => file.slice(root.length + 1)).join(', '))
  for (const file of signable) {
    const status = output(powershell, ['-NoProfile', '-Command', `(Get-AuthenticodeSignature -FilePath '${file.replace(/'/g, "''")}').Status`])
    console.log(`CODE_SIGNING: ${file.slice(root.length + 1)} status=${status}`)
    if (status === 'NotSigned') throw new Error(`File is not signed: ${file}`)
  }
} finally {
  try { rmSync(temp, { recursive: true, force: true }) } catch { /* best effort */ }
  if (thumbprint) {
    try { output(process.env.SystemRoot ? join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe') : 'powershell.exe', ['-NoProfile', '-Command', `Remove-Item -LiteralPath 'Cert:\\CurrentUser\\My\\${thumbprint}' -Force -ErrorAction SilentlyContinue`]) } catch { /* best effort */ }
  }
}
