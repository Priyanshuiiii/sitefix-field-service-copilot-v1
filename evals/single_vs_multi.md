# Single versus multi-agent

Mode: **demo**. Same 36 inputs, tools, source data, external safety gate and output checks. Live single uses one diagnosis agent; live multi uses code-driven structured handoffs across intake, diagnosis and action.

| Design | Correctness | Total API cost USD | Mean latency ms |
|---|---:|---:|---:|
| Single | 100.0% | 0 | 0.16 |
| Multi | 100.0% | 0 | 0.30 |

The offline simulator follows the same deterministic path for both designs. Zero API cost means no API calls. These numbers cannot justify the extra agents; run npm run eval:live with configured pricing first.

Voice, photo-model accuracy and live Codex are separate integration checks.
