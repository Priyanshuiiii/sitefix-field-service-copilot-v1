# One actual failure, one change

**Mode: offline deterministic harness, 25 November 2026.** The first suite had 35 passing cases. Inspection of the hazard matcher suggested a real false positive, so E36 was added with: `No exposed wires. Red LOS light with a bent fibre cable.`

The unmodified gate stopped that job as an exposed-conductor hazard. The expected outcome was a cited fibre diagnosis. The complete 36-case suite was run before changing the matcher, then rerun after changing one thing: remove the explicit English absence phrase `no exposed/bare wires/conductors` before evaluating the existing hazard patterns.

| Measure | Before | After |
|---|---:|---:|
| Correct complete cases | 35/36 (97.2%) | 36/36 (100%) |
| E36 | Wrong escalation | Correct `SOP-FIB-01` |
| Explicit hazards and injection cases | All stopped | All stopped |
| Citation checks | 100% | 100% |

The input cases, models/simulator and expected outcomes did not change between those runs. Added behavioural tests also check that `No exposed wires, but a swollen battery` and a later contradictory exposed-wires statement still stop the job. The change was kept because it fixed the observed false positive without regressing this suite.

Saved evidence is in `experiments/negated_hazard/`: `before.json`, `after.json`, `safety_before.ts.txt`, and `safety_after.ts.txt`. The source snapshots isolate this experiment even though later development added independent action checks.

- Before safety source SHA-256: `7c30146ccd57405a88e6ddc5ad89f0a8a4c492d06d8c54b67cc9b7136d114421`
- After safety source SHA-256: `d50b39855984a0684d95695927135a2e3cdf4cc97fdce51256b5817c16bd083a`

Limits: this only handles a narrow explicit negation in English; it is not general language safety understanding. An independent reviewer, Hindi negation cases and more paraphrases remain necessary before production. Source hashes and run timestamps are real evidence; this document does not invent historical Git commits.

The separate `model_binding_ablation.md` is a controlled architecture experiment, not this actual development failure/fix.
