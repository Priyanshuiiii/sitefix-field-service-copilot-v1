# Submission checklist

Use this to distinguish working code from evidence that still needs your participation.

| Brief item | Status | Evidence / next step |
|---|---|---|
| Early 30+ evals | Done | Initial 35 cases committed in `34329ca` before implementation; 36 current cases |
| 3 SDK agents | Implemented, live unverified | `src/agents.ts`; structured code-driven handoffs |
| 4+ typed tools | Done | 4 read tools plus approval-required proposal tool; JSON schemas in bootstrap |
| 30+ SOPs / 5 Hindi | Drafts complete | 31 useful SOPs + 1 injection; personally review and record sign-off |
| 15 equipment photos | Collected | Public-domain/CC0 manifest and hashes; human photo annotations pending |
| Public maintenance dataset | Imported | 124,494 source rows; author-confirmed Kaggle URL and CSV hash recorded; review the dataset licence |
| 50 sites and inventory | Done | Fictional mapping with source observation IDs |
| Voice with text fallback | Implemented, live unverified | STT → same harness → TTS; browser demo fallback; record actual first-audio measurements |
| Cited retrieval | Done offline | Exact metadata filters + local TF-IDF vectors; output materialised from source |
| Outside-agent guardrails | Done as prototype | Rules, source-bound output, approvals; assess broader hazard coverage |
| Supervisor handover | Local simulation | Queue is real locally; replace adapter with actual alert delivery for a pilot |
| Codex diff task | Implemented, demo tested | Opt-in live SDK, local sandbox; run a real task and verify OS isolation |
| Harness outside task workspace | Done locally | State in `.runtime/harness`; coding task in OS temp; external credentials |
| Crash recovery / idempotency | Tested locally | Atomic snapshot and persisted decision IDs; not distributed exactly-once |
| Correctness/cost/latency table | Offline complete | `evals/results.csv`; run `npm run eval:live` for model evidence |
| Calibrated model grader | Needs you | Label ≥20 candidates, then run `npm run grade` / `--live-candidates` |
| One failure / one fix | Done offline | `evals/before_after.md` with actual source snapshots and full-suite evidence |
| Single vs multi | Offline comparison complete | Live comparison still needed to justify extra agents' cost |
| Model per step | Configured | Strong reasoning diagnosis + small non-reasoning routing; confirm project access |
| Cost per task | Accounting implemented | Inject current text prices; reconcile audio usage; no invented live costs |
| Design note | Draft complete | `design_note.pdf`, 2 pages; review against your deployment decisions |
| Customer readout | Draft complete | `readout.pdf`, 1 page; recommends iteration, not pilot expansion |
| Reflection | Factual draft | Rewrite in your own words after using the app and live runs |
| Demo recording | Needs you | Follow `docs/demo_script.md`; record 5–10 min and update `demo_link.txt` |
| Private company repository | Needs destination | Local Git repository exists; no remote was created or material published |
| Browser / microphone QA | Incomplete here | Access bridge failed; manually check desktop/mobile layouts and voice |

Do not mark open items complete merely because the offline tests pass. The assignment's targets must ultimately be supported by your own live evaluation evidence.
