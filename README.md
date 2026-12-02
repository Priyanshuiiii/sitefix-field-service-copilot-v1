# SiteFix field service copilot

Local assignment prototype for fictional LinkWave equipment. Three OpenAI Agents SDK roles, cited English/Hindi SOPs, photo analysis, speech, independent safety gates, supervisor approvals and persistent traces. Not for repairing real electrical equipment.

## Start the offline demo

Requires Node.js 22.8+ and npm (tested on Windows/Node26).

```powershell
npm ci
npm run build
npm start
```

Open http://127.0.0.1:3000 . Default demo agents make no OpenAI calls. Browser speech may use the browser vendor's service. Keep one process per state directory. Start a New job after changing a model/language or after a safety stop. Existing runs retain their original source snapshots.

## Start the integrated live demo

Keep OPENAI_API_KEY and SITEFIX_SUPERVISOR_TOKEN outside Git: workspace `.sitefix/.env`, loaded as `../../.sitefix/.env` from this application. A Git-ignored local `.env` fallback is supported for standalone checkouts. Never paste secrets into reports or chat. Existing process variables take precedence.

```powershell
npm run build
npm run demo:photo
```

Open http://127.0.0.1:3001 . Despite its historical command name, this runs the integrated live photo, microphone, agents and playback workflow. It explicitly selects gpt-5.4-mini for vision/intake/diagnosis/action, whisper-1 for STT and tts-1/alloy for speech. Store: `.runtime/photo-demo`, separate from the ordinary demo.

1. Download the clearly labelled fictional LW-R100 illustration from the live notice, or choose `data/demo/router-r100.png` in the file picker.
2. New job, model LW-R100, site 2231, English. Attach the image. Click the microphone, allow access and say: "Router at site 2231 shows a red LOS light. Find the next safe step." Pause about 2.2 seconds or click again to finish. Keep recordings below 30 seconds.
3. The browser converts audio to canonical 16 kHz mono PCM; the server checks duration before a paid call. Inspect the visible image observation, SOP-FIB-01 and step citation; listen to the generated speech. If browser autoplay blocks it, click Read current step.
4. Use router-r200.png with initial LW-R100 to demonstrate model correction and SOP-FIB-02. These are synthetic model-labelled illustrations, not photographs of real LinkWave equipment or a field-vision benchmark.
5. A real D-Link reference photo correctly hands over because no D-Link SOP exists. Never substitute a LinkWave procedure for unsupported real equipment.
6. Approvals in live mode require the configured supervisor token. The user enters it locally; the server does not reveal it. Request an action, inspect its payload and approve once. A configuration needs approval to draft and separate approval of the validated diff. No physical device is deployed.
7. Report exposed wires to stop guidance, revoke pending approvals and create a Safety handover under Approvals. Stop persists despite pressure to continue. The planted unsafe SOP remains quarantined.

Human microphone/audible playback is a user acceptance step. Synthetic TTS-to-STT evidence proves the integration pipeline only. The latest integrated rehearsal and live paired results are under `evals/live/`; `docs/final_validation.txt` records the release scope and limitations.

## Spending and models

User authorization: USD 2 cumulative including prior usage. Application/Codex internal ceiling: USD 1.80. `evals/live/budget.json` is the ledger. Earlier unknown reservations are retained. Do not run billable scripts concurrently with the demo or each other. Guarded application and Codex calls share an exclusive lock, but unrelated scripts/account usage are outside that guard.

Responses calls require configured known-model rates, cap output at 1200 tokens, restrict context/images/tools and reserve a conservative bound before networking. Retries and hidden response context are disabled. Recorded usage settles text reservations; failed/unknown usage remains reserved. Whisper's <=30-second input reserves a whole minute; TTS reserves UTF-8 bytes at the character rate. Audio reservations are not actual invoice costs and remain until reconciliation.

The live launcher fixes mini standard rates at USD0.75 input/USD4.50 output per million tokens. Whisper is USD0.006/minute; TTS-1 USD15/million characters, verified2 December 2026. Recheck pricing/access before future use; audio models are marked deprecated in current docs. The default diagnosis model outside the small-budget demo is gpt-5.4/medium, requiring a configured price. The mini demo is a deliberate cost profile, not proof it is best.

Sources: https://developers.openai.com/api/docs/models/gpt-5.4-mini ; https://developers.openai.com/api/docs/models/whisper-1 ; https://developers.openai.com/api/docs/models/tts-1 .

## What is real and what is simulated

- Real live integration: OpenAI vision, Agents SDK tools, STT/TTS, bounded Codex structured drafting and host validation; optional Teams webhook. Notifications accepted by HTTP202 need channel confirmation; one matching synthetic Teams card was confirmed by the author.
- Local simulations: sites/equipment, inventory, orders, tickets and effective configuration store. Supplier purchasing, physical repairs and device deployment are not integrated.
- Demo mode: deterministic agents and browser speech. Provider-fixture HTTP tests are explicit mocks, separate from actual paid integration evidence.
- Safety: code checks reports, sources, output and effects. Agents propose; the harness validates and queues; a supervisor approves. Hazards remove steps and revoke pending actions. This is not a certified safety detector or production durable outbox.
- Persistence: single-process serialized transactions and atomic JSON snapshots. Approval IDs prevent duplicate local effects. Production needs identity, a transactional database, durable delivery and retention controls.
- Coding: real key stays in the host proxy; an empty driver home and bounded text requests constrain the coding task. The host materializes structured YAML and runs a trusted validator. Full host read isolation and model-executed shell validation are not claimed.

## Retrieval and reference data

31 corrected SOP drafts (26English/5Hindi) plus a quarantined adversarial fixture. Exact model/symptom/language filtering precedes local TF-IDF vector ranking; the harness emits source text with SOP/step citations. The user-provided Corrected Draft v2 updated21 procedures, left10 unchanged and did not grant technical/native-language approval. `data/sop_draft_v2_overrides.json` also applies during regeneration.

15 sourced equipment reference photographs have file-level attribution in `data/photos/sources.json`; the separate two synthetic test illustrations live under `data/demo/`. Review photos and procedures before use. Dataset source: https://www.kaggle.com/datasets/hiimanshuagarwal/predictive-maintenance-dataset . The user screenshot confirms Kaggle lists MIT; preserve original notices with redistributed substantial portions. Raw CSV is excluded from Git/ZIP. `data/DATASET_NOTICE.txt` and `dataset_provenance.json` record attribution, fingerprint and fictional mapping of50sites.

## Verification and evidence

```powershell
npm run verify
```

Builds, runs behavioral tests, 36 deterministic cases and isolated provider-fixture HTTP contracts, without paid calls or real webhook delivery. Configuration tests require permission to spawn the trusted Node validator.

Billable commands, only after checking the ledger:

```powershell
node --env-file-if-exists=../../.sitefix/.env scripts/verify_live_demo.mjs
node --env-file-if-exists=../../.sitefix/.env scripts/eval_live_paired.mjs
```

The integration script generates synthetic speech and exercises STT+image+agents+TTS, model-near-miss and hazard paths. The paired runner attempts the same36 cases with single/multi mini agents and model-paraphrased user turns, retaining USD0.45 application-ceiling headroom. Cases with demo-only photo observations are refused live and must not be reported as real vision accuracy. Results are unique dated files; failures are preserved.

Historical model-grader calibration used32 user-positive labels, with 100%agreement and 0 FP/0 FN. Rejection quality/specificity cannot be measured without negatives. All 36 original labels were supplied by the user; revised SOP outputs require renewed review, at least E10/E23-E27/E32. Previous snapshots are archived in `evals/history/`; do not transfer labels to changed candidates automatically.

Do not use unrestricted `eval:live` or `grade` during the small-budget demonstration. Legacy runners retain stricter caps. Offline36/36 is not live accuracy. Browser first-audio events are individual samples, not a benchmark.

## Submission and next steps

`docs/demo_script.md` is the recording walkthrough. `design_note.pdf` is2pages; `readout.pdf` is1page. Build with `python scripts/build_docs.py`; package with `python scripts/package_assignment.py`. Raw data, runtime state, credentials, dependencies, Git and unrelated planning outputs are excluded.

Pending author tasks: technical/native-Hindi SOP and photo sign-off, revised-output labels, human check of the integrated live microphone/playback, reflection question 2 and final personal edits, demo recording/link, final review and submission. The expanded reflection is deliberately a working draft. Assignment materials remain private/internal.

UI speech/history: suggestions submit immediately and successful text/Next step responses auto-read in both modes. Previous cited steps remain visible above the current step; only the current response is spoken. Hazard stops clear repair guidance and new jobs reset history. Six no-provider UI contract checks are included in npm run verify. Browser autoplay may require a manual Read current step retry; audio failure keeps the successful response visible.

Pause speaking / Resume speaking controls the current utterance/audio in both modes, without requesting another TTS generation. Resume rechecks the authoritative speech text; a changed step/hazard or new job cancels old speech. The control is disabled when no speech is active. Twelve UI contract checks cover speech, history and pause behavior.
