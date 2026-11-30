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
 *
 * `npm run build` and `npm run dev` run the sync automatically, so a release
 * only needs the number in version.json (or one `npm run version:bump`).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const versionPath = join(root, 'version.json')
const bump = process.argv.includes('--bump')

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

// 1) The app itself.
writeFileSync(
  join(root, 'src', 'version.ts'),
  [
    '// Generated from version.json by scripts/version.mjs — do not edit.',
    '// Run `npm run version:sync` (or any build) after changing version.json.',
    `export const APP_VERSION = '${versionName}'`,
    `export const APP_VERSION_CODE = ${versionCode}`,
    '',
  ].join('\n'),
)

// 2) The manifest installed APKs check on every launch/resume.
writeFileSync(
  join(root, 'public', 'apk-version.json'),
  `${JSON.stringify(
    {
      versionCode,
      versionName,
      url: 'https://sabeel-class.pages.dev/sabeel-class.apk',
      notes,
    },
    null,
    2,
  )}\n`,
)

// 3) The Android build numbers.
const gradlePath = join(root, 'android', 'app', 'build.gradle')
if (existsSync(gradlePath)) {
  const gradle = readFileSync(gradlePath, 'utf8')
  const patched = gradle
    .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
    .replace(/versionName\s+"[^"]*"/, `versionName "${versionName}"`)
  if (patched !== gradle) writeFileSync(gradlePath, patched)
}

// 4) npm metadata (kept in step so nothing keeps a second version).
const pkgPath = join(root, 'package.json')
const pkg = readFileSync(pkgPath, 'utf8')
const patchedPkg = pkg.replace(/"version"\s*:\s*"[^"]*"/, `"version": "${versionName}"`)
if (patchedPkg !== pkg) writeFileSync(pkgPath, patchedPkg)

console.log(`Synced version ${versionName} (${versionCode}) to app, manifest, Android and package.json`)
