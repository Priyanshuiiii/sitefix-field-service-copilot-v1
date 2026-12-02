# Submission checkpoint - 2 December 2026

The detailed requirement-by-requirement status is in `docs/requirements_matrix.txt`. Workspace `PRIORITY.txt` is the current handover.

Verified: 30 behavioral tests, 36 deterministic eval cases, provider-fixture HTTP media contracts, demo HTTP business flow and native Edge intake/step/hazard/injection/two-stage config approvals. Small live English/Hindi/vision/synthetic-speech checks and a host-validated structured Codex draft are recorded under `evals/live/`.

Codex returns structured YAML; the host checks semantic values, writes the temporary candidate and runs the trusted validator. Its API proxy holds the real key outside the subprocess and bounds model/input/output/request count and cumulative reservations. This is not a claim of full host read isolation.

Secrets now live outside the Git root in workspace `.sitefix/.env`; npm scripts load the external path. Keep secrets out of artifacts. Demo remains default.

Still required before complete submission: genuine SOP/Hindi/photo review and source licence confirmation; review of four remaining multi-turn labels (32 labels/calibration already complete); full live held-out targets/paired comparison with a sufficient bounded budget; microphone/playback and real first-audio measurements; completion of interrupted photo/mobile UI QA; external webhook verification if claiming delivery; private company repository destination; personal reflection; demo recording/link and author review/submission.

The PDFs are updated drafts, not operational sign-off. Do not report offline 36/36 or one-case SDK checks as live benchmark accuracy. Preserve failure evidence and budget reservations. Nothing has been submitted to the assessor or published.

Latest: user accepted English demo silence-to-submit. Grader calibration on 32 user-positive labels completed, 100% agreement with FP/FN counts zero; specificity unmeasurable. Per-turn review supplement supplied for four blank labels. Browser checks delegated to user; external URL-dependent actions prepared, not performed.

Teams integration update: 31 local tests pass. User supplied workflow configured only in external secrets. One synthetic Adaptive Card test received HTTP202; Teams channel appearance awaits user confirmation. No URL/signature is recorded in evidence.

External delivery confirmed: user supplied Teams screenshot showing the matching SiteFix TEST card in deck-channel, with hazard, site/model, trace and alert ID. evals/webhook_verification.json records this one-test acceptance; no additional message sent.
