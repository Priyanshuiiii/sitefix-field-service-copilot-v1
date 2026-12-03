# SiteFix reflection and learning notes

## 1. My contribution and remaining responsibilities

I developed SiteFix with assistance from Codex only. I set priorities, defined API spending limits, reported problems, and tested the mobile layout and English/Hindi voice flows. I supplied 36 evaluation decisions, checked supervisor notifications in Teams, and provided corrections for incomplete Hindi procedures. Codex helped me draft code, investigate failures, and prepare documentation. My remaining responsibilities include arranging technical and native-Hindi review of the revised procedures, reviewing changed evaluation outputs, checking live microphone and playback behaviour, and completing the demonstration and submission.

## 2. The hardest problem for me

The hardest problem was keeping the whole workflow consistent when new information changed an ongoing job. A technician could receive a repair step, request an action, and then report a hazard. The system needed to stop the guidance, cancel pending approvals, and prevent old instructions from being spoken or restored after a refresh. Coordinating the AI response, saved job state, screen, and audio made this challenging. With Codex, I worked through these cases and reviewed the checks around them. I learned why safety decisions must live in application logic, with the same rules applied across every part of the workflow.

## 3. What I have worked on and what I am learning

I am learning how retrieval, agent coordination, structured tools, and evaluation fit together in an AI application. SiteFix helped me understand why recognising equipment is not enough: guidance must match a supported procedure and include the right citations. I also learned to distinguish a model's suggestion from an approved action, preserve progress across refreshes, and prevent retries from repeating an action. Reviewing Hindi procedures showed me how translation can lose important conditions. Testing and cost tracking helped me separate a successful demonstration from reliable performance across different cases.

## 4. Future roadmap with one more week

I would prioritise technical and native-Hindi review, then update the evaluations affected by procedure changes. I would test more unsupported-equipment, hazard, and rejection cases, alongside real microphone and playback checks. Within a confirmed API budget, I would compare single-agent and multi-agent results on the same cases for correctness, cost, and latency. I would also improve notification delivery and supervisor authentication, refresh the reports and submission package, and record a clear demonstration. The focus would be stronger evidence and dependable behaviour before considering a real-world pilot.
