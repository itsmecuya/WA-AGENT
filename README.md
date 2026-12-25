<<<<<<< HEAD
# WA AGENT

On-device Android WhatsApp Bot automation platform (`wa.agent.cuya`, v1.0.0 Build 1).

> Derived from upstream **CUYARA Core** (`itsmecuya/CUYARA-Core`) by **SURYA ALFARIZKY (`@ITSME.CUYA`)**. Licensing and attribution notices are preserved in [LICENSE](LICENSE) and [NOTICE](NOTICE).

## Identity

| Field | Value |
| --- | --- |
| **Application Name** | WA AGENT |
| **Application ID / Namespace** | `wa.agent.cuya` |
| **Version Name** | `1.0.0` |
| **Version Code** | `1` |
| **Min SDK / Target SDK** | Android 8.0 (API 26) / Android 16 (API 36) |

## Included Capabilities

- Multi-device WhatsApp runtime (Baileys) & multi-bot session isolation
- QR code & 8-digit pairing code authentication
- Story manager (Post Story, Auto-Read/Like, Whitelist/Blacklist)
- Group intelligence, moderation, protection, welcome/goodbye, and visual workflows
- Automation Studio, Control Routing, and Private Chat Forwarder
- Scheduler & Broadcast, Personal Reminders & To-Do, and Personal Vault
- Media tools (Stickers, Brat, Sticker Audio, QR Maker, PDF Maker for Images/DOCX/XLSX/TXT/CSV/MD)
- AI Assistant & Gemini Smart Auto Reply / Smart Responder
- Plugin Manager & Store ecosystem
- Local Owner PIN security, LAN Dashboard, and Remote Control tunnel
- Material You theme customization & localization (ID/EN)

## Phase 1 Transformation

The following legacy modules were completely removed in Phase 1:
- Business Center (Store, POS, Inventory, CRM, Orders, Finance AI, Thermal Printer/ESC-POS, Bluetooth printer permissions)
- Payment / Payments / Pembayaran settings & webhook handlers
- QRIS (static & dynamic EMVCo/gateway integration)
- Student Workspace

See [project-docs/WA_AGENT_PHASE_1_REPORT.md](project-docs/WA_AGENT_PHASE_1_REPORT.md) for the full transformation audit.

## Scripts

```bash
# Use Bun 1.4.5 and install exactly from the committed lockfile.
bun install --frozen-lockfile
bun run dev       # Start Express + Vite dev server on port 3000
bun run build     # Build frontend bundle into dist/
bun run lint      # Type-check with tsc --noEmit
```
=======
# WA-AGENT
On Proses Whatsapp Agent/BOT Automatitasi 
>>>>>>> 3ab6bd4b3e386f189c6ee0ecd64f7ecb62ea19a2
