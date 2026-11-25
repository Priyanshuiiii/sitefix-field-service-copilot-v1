# Implementation reflection — factual draft

The most useful failure was a false hazard escalation: “No exposed wires” matched the original conductor pattern. We preserved the failing 36-case run, changed one narrow negation rule and reran the full suite. Correctness improved from 35/36 to 36/36 without losing the explicit hazard stops. This demonstrates a local rule improvement, not general safety understanding.

Source-bound output made citation checks stronger: the harness selects the procedure text itself, rather than trusting a model to generate both a repair instruction and its citation. Persisted approval IDs also made retries testable. A request can remain pending, be rejected or be revoked by a later hazard; concurrent approval retries create only one local effect.

The largest remaining uncertainty is live behaviour. No API credential was present, so SDK calls, vision judgement, voice latency and model-grader agreement were not verified. Offline deterministic success cannot establish those properties. The browser bridge also prevented interactive visual/microphone QA. Public-domain image collection required licence filtering and manual relevance checks; metadata alone admitted an irrelevant game-console image, which was removed.

With another week, prioritise human SOP/Hindi review, your own labelled calibration cases (including failures), live near-miss and photo/audio evals, and a real supervisor notification adapter. Then compare the live cost and latency of one agent against three. Keep the extra agents only if evidence justifies them. Move the local snapshot store to a transactional database and coding tasks to an isolated worker before any production pilot.

**Author task:** revise this in your own words after running the system. Add what you personally found difficult, what you changed and why, and the live evidence you collected. This draft does not claim personal experience on your behalf.
