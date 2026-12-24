# CUYARA Core — Rust Feasibility Study

**Project**: CUYARA Core (`com.cuyara.core`)  
**Baseline**: v1.1.0  
**Scope**: Technical feasibility assessment of introducing Rust for selected native or computationally intensive modules (without rewriting the application).

---

## 1. Executive Recommendation

**Recommendation: Do NOT introduce Rust dependencies or native Rust binaries at this stage.**

Keep the existing production stack intact:
- **UI**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4
- **Runtime**: Node.js (embedded via **Javet 6.0.4** on Android `arm64-v8a`)
- **Messaging Transport**: `@whiskeysockets/baileys` 7.0.2
- **Native Shell**: Kotlin / Android WebView / ForegroundService / Android Keystore

Rust should only be reconsidered **if future device-level profiling** on target ARM64 hardware (e.g., Redmi Note 8 Pro / Helio G90T) demonstrates a repeatable CPU, memory, or latency bottleneck in a specific isolated workload that cannot be resolved in TypeScript/Node.js or via already-bundled native Android libraries.

---

## 2. Workload-by-Workload Evaluation

| Subsystem | Current Implementation | Bottleneck Profile | Rust Benefit | Integration Cost | Verdict |
|---|---|---|---|---|---|
| **UI & Rendering** | React 19 + Tailwind + CSS in Android WebView | GPU compositing / blur / DOM node count | None (WebView renders DOM/CSS) | N/A | **Keep TS/CSS** — optimize blur layers & log DOM windowing |
| **WhatsApp Protocol (Baileys)** | `@whiskeysockets/baileys` 7.0.2 (WS + protobuf + Signal) | I/O-bound, protocol-evolution churn | Low; would require maintaining a custom fork/port of Baileys | Very High | **Keep Baileys** |
| **Encryption & Keystore** | Node.js `crypto` (OpenSSL AES-256-GCM / scrypt / HKDF) + Android Keystore | Already hardware-backed / native C/ASM under OpenSSL | Negligible (<5% delta vs OpenSSL ASM) | High (JNI + ABI maintenance) | **Keep Node crypto + Android Keystore** |
| **Media & Sticker Processing** | `FFmpegKit 8.1.9` (native C/ASM) + Android native bridges | Heavy codec work already runs outside JS event loop | Low vs tuned FFmpegKit | High (extra `.so` bloat) | **Keep FFmpegKit** |
| **PDF / DOCX Rendering** | `pdf-lib` + `fontkit` + `jszip` in JS | Occasional burst CPU on large docs | Moderate (2–5× faster layout/font subsetting) | High (JNI/N-API bridge, font parity bugs) | **Monitor first**; benchmark before considering |
| **ZIP Backup / Archive Streaming** | `jszip` in JS | Memory spikes only on very large archives | Moderate (streaming deflate in Rust) | Medium-High | **Keep JS** unless archives regularly exceed 100 MB on device |
| **Message Filtering / Regex / Logs** | In-memory JS arrays & capped retention | Negligible (<1 ms per event) | None (FFI call overhead > JS work) | High | **Keep TS** — cap DOM rows in WebView |

---

## 3. Native Interoperability, Binary Size & Overhead

Introducing Rust into `com.cuyara.core` adds concrete costs on Android:
1. **JNI / FFI Overhead**: Crossing Java ↔ Rust (JNI) or Javet V8 ↔ Rust (C-ABI / N-API) requires buffer copying/marshaling. For small payloads (messages, hashes, JSON), bridge overhead often *exceeds* pure V8 execution time.
2. **APK Size**: Even a stripped `arm64-v8a` Rust `cdylib` (`opt-level = "z"`, LTO) typically adds **1.2 MB – 6+ MB** per ABI depending on crates (e.g., `image`, `flate2`, `pdf`, `ring`). Multi-ABI builds multiply this cost.
3. **Build & CI Complexity**: Requires installing `rustup`, `cargo-ndk`, and Android NDK toolchains across CI and developer machines, slowing builds and complicating reproducible release signing.
4. **Maintenance Risk**: Splitting business logic across Kotlin, TypeScript, and Rust raises defect surface area and onboarding friction for contributors.

---

## 4. Profiling Gates Before Future Re-Evaluation

Only open a focused Rust spike if **real on-device profiling** confirms at least one of:
- A single synchronous JS operation blocks the Node.js event loop for **> 150 ms p95** under realistic load.
- Peak Node RSS/Heap caused by a pure-JS buffer operation (e.g., large PDF/DOCX/ZIP generation) exceeds **> 120 MB** delta and causes Android LMK kills.
- An existing native library (`FFmpegKit` / OpenSSL / Keystore) cannot fulfill a required format or latency SLA.

If a gate is met in the future, isolate the candidate behind a clean interface (e.g., `server/docxPdfRenderer.ts`), ship a JS fallback, and measure wall-clock latency, RSS delta, and APK byte delta before merging.

---

## 5. Summary

- **Current recommendation**: Zero Rust migration; **0 bytes** added to APK; **0 new native build dependencies**.
- **Near-term highest ROI optimizations**: WebView CSS compositor hygiene (removing global hover `drop-shadow` filters), bounded glass blur usage, and windowed log DOM rendering — all implemented in this pass.
