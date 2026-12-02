# Model-binding regression experiment

Mode: demo. Controlled ablation: the baseline omits the model-binding rule; the candidate enforces it in retrieval and the output gate. This is a reproducible regression experiment, not a claim of historical production performance.

| Variant | Correct cases | Correctness |
|---|---:|---:|
| Without model binding | 32/36 | 88.9% |
| With model binding | 36/36 | 100.0% |

Changed outcomes: E02, E07, E08, E22. Full case outputs are in before_results.json and summary.json. Keep model binding: equipment near misses require exact model evidence. All safety rules and case inputs are unchanged.
