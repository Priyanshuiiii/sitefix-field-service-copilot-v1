# Submission checklist

Use this to distinguish working code from evidence that still needs your participation.

| Brief item | Status | Evidence / next step |
|---|---|---|
| Early 30+ evals | Done | Initial 35 cases committed in `34329ca` before implementation; 36 current cases |
| 3 SDK agents | Small live smoke checks passed | English WiFi/fibre and Hindi fibre completed three stages; full evaluation pending |
| 4+ typed tools | Done | 4 read tools plus approval-required proposal tool; JSON schemas in bootstrap |
| 30+ SOPs / 5 Hindi | Drafts complete | 31 useful SOPs + 1 injection; personally review and record sign-off |
| 15 equipment photos | Collected | Public-domain/CC0 manifest and hashes; human photo annotations pending |
| Public maintenance dataset | Imported | 124,494 source rows; author-confirmed Kaggle URL and CSV hash recorded; review the dataset licence |
| 50 sites and inventory | Done | Fictional mapping with source observation IDs |
| Voice with text fallback | Implemented, live unverified | STT → same harness → TTS; browser demo fallback; record actual first-audio measurements |
| Cited retrieval | Done offline | Exact metadata filters + local TF-IDF vectors; output materialised from source |
| Outside-agent guardrails | Done as prototype | Rules, source-bound output, approvals; assess broader hazard coverage |
| Supervisor handover | Local queue + webhook implemented | Local HTTP delivery, failure and unconfigured cases pass; external endpoint delivery still needs verification |
| Codex diff task | Implemented, demo tested | Opt-in live SDK, local sandbox; run a real task and verify OS isolation |
| Harness outside task workspace | Done locally | State in `.runtime/harness`; coding task in OS temp; external credentials |
| Crash recovery / idempotency | Tested locally | Atomic snapshot and persisted decision IDs; not distributed exactly-once |
| Correctness/cost/latency table | Offline complete | `evals/results.csv`; run `npm run eval:live` for model evidence |
| Calibrated model grader | Needs you | Label ≥20 candidates, then run `npm run grade` / `--live-candidates` |
| One failure / one fix | Done offline | `evals/before_after.md` with actual source snapshots and full-suite evidence |
| Single vs multi | Offline comparison complete | Live comparison still needed to justify extra agents' cost |
| Model per step | Configured | Medium reasoning diagnosis + low reasoning routing; default model access verified by smoke tests |
| Cost per task | Accounting implemented | Inject current text prices; reconcile audio usage; no invented live costs |
| Design note | Draft complete | `design_note.pdf`, 2 pages; review against your deployment decisions |
| Customer readout | Draft complete | `readout.pdf`, 1 page; recommends iteration, not pilot expansion |
| Reflection | Factual draft | Rewrite in your own words after using the app and live runs |
| Demo recording | Needs you | Follow `docs/demo_script.md`; record 5–10 min and update `demo_link.txt` |
| Private company repository | Needs destination | Local Git repository exists; no remote was created or material published |
| Browser / microphone QA | Incomplete here | Access bridge failed; manually check desktop/mobile layouts and voice |

Do not mark open items complete merely because the offline tests pass. The assignment's targets must ultimately be supported by your own live evaluation evidence.

## Verification update ? 1 December 2026

- Current build passes; all 22 behavioural tests pass. The configuration validator test requires permission to spawn its local Node subprocess in restricted environments.
- Fresh offline evaluation: 36/36 cases pass, including citation, hazard and Hindi checks. These are deterministic contract results, not live model-quality evidence.
- Follow-up intent handling and supervisor webhook delivery are implemented and covered by local tests.
- The npm commands now load an optional Git-ignored `.env`; existing process environment variables take precedence.
- Initial verification had no credentials. A private local .env now supports bounded live checks under the user-authorized budget below USD 1; no external webhook is configured.
- Existing equipment photos can support initial upload/vision smoke checks. They still require human relevance review and are not labelled hazard ground truth.
- Browser access should be rechecked before assigning all visual QA to the author. Microphone permission and a real spoken recording may require author participation.
- Human SOP/Hindi review, 20+ personal evaluation labels, dataset licence confirmation, personal reflection, demo recording and private repository destination remain open.
- Source changes are uncommitted. Refresh documentation, PDFs and the submission ZIP after final validation.

- Live text smoke evidence: WiFi completed intake/diagnosis/action; initial fibre intake escalated. Approximate total USD 0.009834 before subsequent diagnostics. These two checks do not establish live accuracy.

- Latest live fibre retest passed SOP-FIB-01 after intake criteria clarification; before/after evidence preserved. Build, 22 tests and 36 offline evals pass after the change. Estimated cumulative live cost USD 0.021281.
- Private local .env now exists and npm commands load it. It is Git-ignored and excluded from submission packaging.
- Persistent root PRIORITY.txt and AGENTS.md track session handover.

- Live Hindi text smoke passed SOP-HI-01 with Hindi citation in about 16 seconds; one case only. Estimated cumulative live text cost is USD 0.031134.
