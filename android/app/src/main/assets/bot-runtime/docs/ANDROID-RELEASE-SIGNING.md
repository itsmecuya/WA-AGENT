# Android Release Signing, Key Custody & Distribution Guide — CUYARA Core

- **Application ID / Namespace**: `com.cuyara.core` (Debug builds install side-by-side as `com.cuyara.core.debug`)
- **Version Baseline**: `versionCode = 1`, `versionName = "1.0.0"` (`minSdk = 26`, `targetSdk = 36`, ABI `arm64-v8a`)
- **Designated Key Alias**: `cuyara-core`
- **Current Key Status**: **NO keystore binary or password is stored in this repository or workspace.** The separate permanent Core Release keystore (`cuyara-core`) is held securely by the owner and configured exclusively via untracked `android/keystore.properties` or Core GitHub Actions encrypted secrets (`CUYARA_CORE_*`). Release builds are **fail-closed** when Core signing credentials are absent and never fall back to CUYARA Lite credentials.

---

## 1. Audit Summary & Key Separation Rules

1. **No Embedded Secrets**: Zero `.jks`, `.keystore`, `.p12`, `.pfx`, `keystore.properties`, or signing passwords are stored in tracked source files, `project.zip`, or Android `assets/`.
2. **Complete Core vs Lite Key Isolation**:
   - **Never** reuse the CUYARA Lite (`com.cuyara.lite`) keystore or `CUYARA_LITE_*` variables in CUYARA Core.
   - `debug` builds use `com.cuyara.core.debug` (`-debug` version suffix) and Android's default debug key (or optional `CUYARA_CORE_DEBUG_*` CI secrets) and remain **100% independent** of Release credentials.
   - `release` builds use `com.cuyara.core`, APK Signature Scheme **v2 & v3** (`enableV1Signing = false`, `enableV2Signing = true`, `enableV3Signing = true`), and **fail immediately** via `GradleException` if Release keystore credentials are missing or the keystore file does not exist.
   - **Never** generate a duplicate keystore inside this repository, and **never** commit passwords or keystore files to Git.

---

## 2. Generating / Inspecting Your Core Release Keystore (Outside Repo on Owner Machine)

The CUYARA Core owner maintains the permanent Release keystore (`cuyara-core`) outside tracked repositories. If verifying or auditing the certificate fingerprint locally on a trusted personal machine:

```powershell
# Inspect alias and certificate fingerprint (do NOT pass passwords on CLI)
keytool -list -v `
  -keystore "$HOME\cuyara-core-keys\cuyara-core-release.jks" `
  -alias "cuyara-core" | Select-String -Pattern "Alias name:|Owner:|Issuer:|Valid from:|SHA1:|SHA256:"

# Reference keytool creation syntax (for disaster-recovery documentation only — do NOT replace an existing permanent keystore):
# keytool -genkeypair -v -storetype PKCS12 -keystore "$HOME\cuyara-core-keys\cuyara-core-release.jks" -alias "cuyara-core" -keyalg RSA -keysize 4096 -validity 10000
```

Record the **SHA-256** fingerprint of alias `cuyara-core` in your offline password manager and configure repository variable `CUYARA_CORE_EXPECTED_CERT_SHA256` after your first verified Core CI signing run.

---

## 3. Key Custody & Dual-Backup Policy

1. **Password Manager**: Store the Core keystore password, key password, alias (`cuyara-core`), and SHA-256 fingerprint in an encrypted password manager.
2. **Offline Encrypted Backups**: Keep at least two independent encrypted offline backups of the Core `.jks` file outside any Git checkout.
3. **Repository Protection**: `/.gitignore`, `/android/.gitignore`, and `scripts/bundle-project-zip.mjs` actively exclude `*.jks`, `*.keystore`, `*.p12`, `*.pfx`, `keystore.properties`, and `debug-keystore.properties`.

---

## 4. Local Release Signing Setup

Choose **one** untracked method when authorized to run local Release builds:

### Option A — Untracked `android/keystore.properties`
Copy `android/keystore.properties.example` to `android/keystore.properties` (remains gitignored):

```properties
storeFile=C:/Users/<USER>/cuyara-core-keys/cuyara-core-release.jks
storePassword=<YOUR_STORE_PASSWORD>
keyAlias=cuyara-core
keyPassword=<YOUR_KEY_PASSWORD>
```

### Option B — PowerShell Session Environment Variables
```powershell
$env:CUYARA_CORE_RELEASE_KEYSTORE_PATH = "$HOME\cuyara-core-keys\cuyara-core-release.jks"
$env:CUYARA_CORE_RELEASE_KEY_ALIAS = "cuyara-core"
$secStore = Read-Host "Core Keystore password" -AsSecureString
$env:CUYARA_CORE_RELEASE_STORE_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
  [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secStore)
)
$secKey = Read-Host "Core Key password" -AsSecureString
$env:CUYARA_CORE_RELEASE_KEY_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
  [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secKey)
)
```

---

## 5. GitHub Actions CI Release Signing Setup (`itsmecuya/SC-CUYARA-Core`)

`.github/workflows/ci-build.yml` keeps Debug CI independent (`assembleDebug` runs using `com.cuyara.core.debug`) and signs `assembleRelease` when all 4 Core repository secrets are configured:

| GitHub Repository Secret / Variable | Description |
|---|---|
| `CUYARA_CORE_KEYSTORE_BASE64` | Single-line Base64 encoding of the Core `.jks` keystore file |
| `CUYARA_CORE_STORE_PASSWORD` | Core Release keystore password |
| `CUYARA_CORE_KEY_ALIAS` | Core Release key alias (`cuyara-core`) |
| `CUYARA_CORE_KEY_PASSWORD` | Core Release key password |
| `CUYARA_CORE_EXPECTED_CERT_SHA256` *(Variable, optional until first test)* | Pinned SHA-256 fingerprint of the `cuyara-core` certificate |
| `CUYARA_CORE_RELEASE_TOKEN` | GitHub PAT scoped to publish signed Release APKs to `itsmecuya/CUYARA-Core` |

Optional consistent CI Debug keystore secrets:
- `CUYARA_CORE_DEBUG_KEYSTORE_BASE64`, `CUYARA_CORE_DEBUG_STORE_PASSWORD`, `CUYARA_CORE_DEBUG_KEY_ALIAS`, `CUYARA_CORE_DEBUG_KEY_PASSWORD`.

Security guarantees in CI:
- Temporary decoded keystores are written only to `$RUNNER_TEMP/cuyara-signing/` with `chmod 600`.
- Keystore paths are cleaned up in an `if: always()` step.
- Fail-closed checks inspect `assets/`, artifacts, and APK archives to block any keystore or credential leakage.

---

## 6. Signature Verification Procedure (Once Build Is Authorized)

When a Core Release APK build is performed later, verify it with `apksigner` and `aapt2`:

```powershell
$SdkRoot = "$env:LOCALAPPDATA\Android\Sdk"
$BuildTools = Get-ChildItem "$SdkRoot\build-tools" | Sort-Object Name -Descending | Select-Object -First 1
$ApkSigner = Join-Path $BuildTools.FullName "apksigner.bat"
$Aapt2 = Join-Path $BuildTools.FullName "aapt2.exe"
$ApkPath = ".\android\app\build\outputs\apk\release\app-release.apk"

# 1. Verify v2 & v3 signature schemes
& $ApkSigner verify --verbose --print-certs $ApkPath

# 2. Verify Package ID is com.cuyara.core
& $Aapt2 dump packagename $ApkPath

# 3. Inspect certificate SHA-256
keytool -printcert -jarfile $ApkPath
```

---

## 7. Play Protect & Distribution Notes

- Keep APK Signature Scheme v2 & v3 enabled without obfuscation/tampering flags that interfere with system verification; refer to [`SECURITY.md`](../SECURITY.md).
- Signing status remains **unverified against a physical APK** until an actual Release build and `apksigner` check are executed in a later authorized stage.
