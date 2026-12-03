# SiteFix reflection and learning notes

Draft for author review, 3 December 2026. Based on recorded project activities; confirm the learning statements in your own words before submission. Question 2 now includes a draft answer. This expanded working draft can be shortened to the assignment's half-page reflection after review.

## 1. My contribution and remaining responsibilities

I developed SiteFix with assistance from Codex only, using it to draft code, investigate failures and prepare evidence. My recorded contributions include directing the implementation priorities, setting API spending limits, reporting microphone and automatic-playback problems, and checking the fixes in the browser. I tested the mobile layout and English/Hindi browser voice flows. I supplied 36 evaluation decisions, including detailed checks of multi-turn approvals and hazard revocation. Those labels describe the reviewed snapshots; revised SOP text needs renewed review.

I supplied and tested a Teams workflow destination, confirmed receipt of the synthetic supervisor alert, created the private GitHub repository and completed sign-in for the initial push. I supplied the Kaggle source and licence screenshots. I identified that the first Hindi fibre procedure was condensed, supplied a fuller version and then provided the Corrected Draft v2 report. Its edits were applied to 21 procedures; 10 were unchanged. Supplying that report did not constitute final technical or native-language approval.

At my request, the project also gained AGENTS.md instructions, a PRIORITY.txt handover checklist, implementation-plan spreadsheets and supporting documentation. These were prepared with AI assistance; I should not describe all generated implementation as independently handwritten work.

My remaining responsibilities are qualified technical/native-Hindi review of the corrected SOPs, photo-annotation review, renewed labels for changed outputs, confirmation of playback for revised wording, review of the question 2 draft, final review of the reports, recording the 5-10 minute demonstration and personal submission. The integrated live photo/voice guidance flow, broader live evidence, package refresh and pushing recent changes remain assistant/shared implementation work rather than completed author sign-off.

## 2. The hardest problem for me

The hardest problem for me was making the voice flow work smoothly while keeping the advice safe and correct. A response could appear on the screen, but the audio would not always play automatically. I also had to check that each spoken step matched the correct equipment and the written procedure. I used Codex to investigate the issues, worked through the fixes, and tested the flow in the browser. This helped me understand that a working AI response is only one part of the product. The screen, audio, saved progress, and safety checks all need to work together.

## 3. What I have worked on and what I am learning

The project has given me practical examples of AI engineering beyond prompting. I have reviewed how a technician report becomes structured input, how model-specific retrieval selects a procedure, and how the harness keeps displayed and spoken steps tied to source citations. My testing showed why successful image recognition can still correctly end in a handover when the equipment has no supported procedure. Reviewing Hindi drafts also showed that natural wording alone does not guarantee that all warnings and conditions survive translation.

I am learning to separate a model proposal from an authorised effect. Inventory lookup is read-only; orders, tickets and configuration changes are controlled by the harness. Drafting a configuration and applying its reviewed diff need separate approvals. A later hazard must revoke pending actions. Persisted state and idempotency prevent refreshes or retries from duplicating effects.

For a fresher AI engineer, the main concepts to understand and be able to explain in this project are:

- Agent orchestration: intake, diagnosis and action roles, handoffs and the single-agent baseline.
- Retrieval and grounding: metadata filters, local vector ranking, source IDs and exact cited steps. The current local index uses TF-IDF; it is not an OpenAI embedding service.
- Typed tools and structured outputs: JSON schemas, validation and the difference between reading data and changing it.
- Context engineering: stable instructions, bounded evidence, recent conversation and compaction while authoritative state stays outside the model.
- Independent safety gates: untrusted reports/photos/documents, prompt injection, hazard stops and human approval.
- Persistence and recovery: job state, approval status, transactions, retry safety and duplicate-effect prevention.
- Multimodal pipelines: photo observation, speech recognition and synthesis, browser permissions and asynchronous state checks.
- Evaluation: expected behaviour, human labels, model-grader agreement, false positives/negatives and preservation of failure evidence. All-positive labels cannot measure rejection quality.
- Cost and observability: trace IDs, tool/approval logs, token usage, conservative reservations and cost/latency per complete task.
- Coding isolation: host-held secrets, bounded Codex requests, template validation and reviewable diffs; knowing which isolation guarantees are still incomplete.

AGENTS.md teaches how to state project rules, safety invariants, verification commands and evidence requirements for future coding sessions. PRIORITY.txt teaches task ownership and honest completion tracking. The implementation plans teach how to break requirements into milestones, dependencies and acceptance checks. Together they make assisted development easier to resume and review, but I still need to read the code and explain these concepts myself. Participation is evidence of exposure, not a claim of mastery.

## 4. Future roadmap with one more week

First, finish the supported-photo-to-procedure live journey and restore integrated live audio with conservative spending bounds. Rehearse a supported case, a different-model near miss and a hazard case using clearly identified fictional/reference fixtures. Preserve the unknown-equipment handover rather than inventing repair guidance.

Second, complete native-Hindi and technical review, refresh affected human labels, and add genuine negative labels so grader rejection performance can be measured. Run bounded live photo, voice, Hindi and multi-turn evaluations; compare single versus multi-agent correctness, whole-task cost and latency on the same cases. Any expanded benchmark must fit the remaining authorised budget or receive separate approval.

Third, refresh the README, design note, readout and submission package with only verified results; record the demonstration and push the reviewed changes to the private repository. For a later pilot, prioritise a durable notification outbox, authenticated supervisor identities, transactional storage, image-retention rules and stronger worker isolation. Real supplier/device integrations should follow evidence and approval, with fictional draft procedures kept separate from real repair use.
