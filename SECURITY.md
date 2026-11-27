# Security — Sabeel Class

## Firestore rules — deploy them, do not skip this step

The file `firestore.rules` in this repo is the **only** thing that enforces
per-teacher isolation. The app's client-side checks are a convenience, not a
security boundary — anyone with the Firebase config can call Firestore
directly, so the rules are what actually protect the data.

1. Firebase Console → Firestore Database → Rules.
2. Paste the contents of `firestore.rules`.
3. Click **Publish**.
4. Never leave the database in **test mode** (open to everyone for 30 days).

## What the rules enforce

- A teacher can read/write only documents whose `teacherId` equals their own
  Firebase Auth UID — classes, students, skills, point events, attendance,
  monthly archives and report-send logs.
- A teacher can create only their own teacher document, and cannot change
  their own `role` or `status`.
- Only the admin can approve / reject teacher registrations and change
  roles. The admin is identified by `role == 'admin'` on their teacher
  document; the app grants that role only to the account whose verified
  Google email is `prnccrft@gmail.com` (see `VITE_ADMIN_EMAIL`).
- Everything else is denied by default.

## Known limitations (be honest about them)

- **The admin email is checked in the app, not in the rules.** Firestore
  rules cannot verify a Google email by themselves; they check the `role`
  field on the teacher document. The app writes `role: 'admin'` only when
  the *verified* Google profile email (from Firebase Auth, not a typed
  field) equals `VITE_ADMIN_EMAIL`. The first account to register with
  that email becomes admin. **Register first with prnccrft@gmail.com**
  before inviting other teachers, and check the teacher list in Academy
  Management afterwards. If a wrong account ever gets admin, demote it
  from the admin panel (or directly in Firestore).
- **No parent/student login in v1.** Parent reports are shared by the
  teacher via a WhatsApp link / copied text. Do not put a parent's
  report link anywhere public — the `wa.me` link contains the student's
  points and attendance.
- **API keys in the web build are public by design.** Firebase web API
  keys are not secrets; the security boundary is the Firestore rules
  above plus Firebase Auth. Never put a service-account key, a Gemini
  key, or any admin credential in this repo or in the Cloudflare
  environment variables.
- **Phone numbers are stored as given.** The app normalises them to
  international format for `wa.me` links, but it cannot verify that a
  number belongs to the right parent. Check the number before sending.
