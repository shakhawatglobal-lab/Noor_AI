# QALB Android Release Signing & Backup Guide

This guide documents how to generate, back up, and configure the **official upload keystore** for `com.qalb.companion` (`QALB`).

> **Never commit** `.jks`, `.keystore`, `key.properties`, passwords, or Base64 keystore strings to GitHub. Root `.gitignore` already excludes them.

## 1. Generate a Release Upload Keystore Locally (One-Time)

Run on a trusted private computer with JDK 21 installed (outside this repository folder, e.g. `~/secure-keys/`):

```bash
mkdir -p ~/secure-keys
keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore ~/secure-keys/qalb-upload.jks \
  -alias qalb-upload \
  -keyalg RSA \
  -keysize 4096 \
  -validity 10000
```

- Use strong, unique passwords stored in a password manager.
- Enroll in **Google Play App Signing** when creating the app in Play Console so this key acts as your **upload key** (which Google can reset if ever lost while preserving your app's signing identity).

## 2. Secure Backup & Recovery (3-2-1 Rule)

Keep **at least 3 copies** of `qalb-upload.jks` + its alias + passwords:
1. Primary encrypted storage on your trusted computer.
2. Offline encrypted USB/external drive stored in a safe physical location.
3. Encrypted cloud vault / password manager attachment (e.g., 1Password / Bitwarden encrypted file attachment).

Test restoring the backup once by confirming `keytool -list -v -keystore <copy>` succeeds with your stored passwords.

## 3. Configure GitHub Actions Secrets

Add these **four repository Secrets** in **GitHub → Settings → Secrets and variables → Actions → New repository secret**:

| Secret Name | Value |
|---|---|
| `QALB_ANDROID_KEYSTORE_BASE64` | Single-line Base64 encoding of `qalb-upload.jks` |
| `QALB_ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `QALB_ANDROID_KEY_ALIAS` | Key alias (e.g. `qalb-upload`) |
| `QALB_ANDROID_KEY_PASSWORD` | Private key password |

Generate the Base64 string locally (never commit the output file):

- **macOS / Linux:** `base64 -w 0 ~/secure-keys/qalb-upload.jks` (or `base64 ~/secure-keys/qalb-upload.jks | tr -d '\n'`)
- **Windows PowerShell:** `[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\secure-keys\qalb-upload.jks"))`

## 4. Optional Local Release Signing (Without GitHub Actions)

Create an **untracked** `android/key.properties` (already gitignored):

```properties
storeFile=/absolute/path/to/qalb-upload.jks
storePassword=YOUR_STORE_PASSWORD
keyAlias=qalb-upload
keyPassword=YOUR_KEY_PASSWORD
```

Then run `cd android && ./gradlew assembleRelease bundleRelease`.

## 5. Google OAuth SHA-1 Fingerprint Reminder

After creating the upload key (and after enrolling in Google Play App Signing), copy the **App signing key SHA-1** from **Play Console → Setup → App integrity** (and your upload key SHA-1 if testing locally) if you ever add native Android OAuth clients. (QALB's current Phase 3C flow uses PKCE + Chrome Custom Tabs + `qalb://oauth-callback`.)
