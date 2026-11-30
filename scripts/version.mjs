#!/usr/bin/env node
/*
 * Single source of truth for the app version.
 *
 * version.json -> src/version.ts          (shown in the app, used by update check)
 *              -> public/apk-version.json  (what installed APKs poll for updates)
 *              -> android/app/build.gradle (versionCode / versionName)
 *              -> package.json             (npm version)
 *
 * Usage:
 *   node scripts/version.mjs          sync every target from version.json
 *   node scripts/version.mjs --bump   versionCode +1 and patch +1, then sync
 *   node scripts/version.mjs --check  change nothing; exit 1 if any target drifted
 *
 * `npm run build` and `npm run dev` run the sync automatically, and `lint`
 * runs --check, so a hand-edited generated file or a stale number fails CI
 * instead of shipping.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const versionPath = join(root, 'version.json')
const check = process.argv.includes('--check')
const bump = process.argv.includes('--bump')

if (check && bump) {
  console.error('Use either --check or --bump, not both.')
  process.exit(1)
}

const semver = /^\d+\.\d+\.\d+$/
const raw = JSON.parse(readFileSync(versionPath, 'utf8'))
let versionName = String(raw.versionName || '')
let versionCode = Number(raw.versionCode)
const notes = typeof raw.notes === 'string' ? raw.notes : ''

if (!semver.test(versionName)) {
  console.error(`version.json: versionName must look like 1.2.3 (got "${versionName}")`)
  process.exit(1)
}
if (!Number.isInteger(versionCode) || versionCode < 1) {
  console.error(`version.json: versionCode must be a positive integer (got "${raw.versionCode}")`)
  process.exit(1)
}

if (bump) {
  versionCode += 1
  const parts = versionName.split('.').map(Number)
  versionName = `${parts[0]}.${parts[1]}.${parts[2] + 1}`
  writeFileSync(versionPath, `${JSON.stringify({ versionName, versionCode, notes }, null, 2)}\n`)
  console.log(`version.json bumped to ${versionName} (${versionCode})`)
}

const versionTsPath = join(root, 'src', 'version.ts')
const manifestPath = join(root, 'public', 'apk-version.json')
const gradlePath = join(root, 'android', 'app', 'build.gradle')
const pkgPath = join(root, 'package.json')

const versionTs = [
  '// Generated from version.json by scripts/version.mjs — do not edit.',
  '// Run `npm run version:sync` (or any build) after changing version.json.',
  `export const APP_VERSION = '${versionName}'`,
  `export const APP_VERSION_CODE = ${versionCode}`,
  '',
].join('\n')

const manifestJson = `${JSON.stringify(
  {
    versionCode,
    versionName,
    url: 'https://sabeel-class.pages.dev/sabeel-class.apk',
    notes,
  },
  null,
  2,
)}\n`

function patchGradle(source) {
  return source
    .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
    .replace(/versionName\s+"[^"]*"/, `versionName "${versionName}"`)
}

function patchPackage(source) {
  return source.replace(/"version"\s*:\s*"[^"]*"/, `"version": "${versionName}"`)
}

const targets = [
  { path: versionTsPath, next: versionTs },
  { path: manifestPath, next: manifestJson },
]
if (existsSync(gradlePath)) {
  targets.push({ path: gradlePath, next: patchGradle(readFileSync(gradlePath, 'utf8')) })
}
if (existsSync(pkgPath)) {
  targets.push({ path: pkgPath, next: patchPackage(readFileSync(pkgPath, 'utf8')) })
}

const eol = (text) => text.replace(/\r\n/g, '\n')

if (check) {
  const stale = targets.filter(({ path, next }) => {
    const current = existsSync(path) ? readFileSync(path, 'utf8') : ''
    return eol(current) !== eol(next)
  })
  if (stale.length > 0) {
    console.error(
      `Version drift: version.json says ${versionName} (${versionCode}), but these files disagree:`,
    )
    for (const { path } of stale) console.error(`  ✗ ${relative(root, path)}`)
    console.error('Run `npm run version:sync` (or `npm run version:bump` for a release) and commit the result.')
    process.exit(1)
  }
  console.log(`Version ${versionName} (${versionCode}) is in sync with every generated target`)
} else {
  for (const { path, next } of targets) {
    const current = existsSync(path) ? readFileSync(path, 'utf8') : ''
    if (current !== next) writeFileSync(path, next)
  }
  console.log(`Synced version ${versionName} (${versionCode}) to app, manifest, Android and package.json`)
}
