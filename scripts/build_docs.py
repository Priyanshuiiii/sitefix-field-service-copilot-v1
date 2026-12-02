"""Generate the 2-page design note and 1-page evidence-based customer readout.
Uses a task-local dependency folder when available; otherwise normal Python deps.
"""
import json, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
if (ROOT/'.runtime/python').exists():sys.path.insert(0,str(ROOT/'.runtime/python'))
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, Flowable

navy=colors.HexColor('#15364B');teal=colors.HexColor('#087E84');muted=colors.HexColor('#637C8C');line=colors.HexColor('#DDE7EC')
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='TitleSF',fontName='Helvetica-Bold',fontSize=26,leading=30,textColor=navy,spaceAfter=9))
styles.add(ParagraphStyle(name='EyebrowSF',fontName='Helvetica-Bold',fontSize=8,leading=12,textColor=teal,spaceAfter=8))
styles.add(ParagraphStyle(name='SubSF',fontName='Helvetica',fontSize=11,leading=16,textColor=muted,spaceAfter=16))
styles.add(ParagraphStyle(name='H2SF',fontName='Helvetica-Bold',fontSize=11,leading=15,textColor=teal,spaceBefore=13,spaceAfter=6))
styles.add(ParagraphStyle(name='BodySF',fontName='Helvetica',fontSize=9,leading=13.6,textColor=navy,spaceAfter=7))
styles.add(ParagraphStyle(name='SmallSF',fontName='Helvetica',fontSize=7.5,leading=10.8,textColor=muted,spaceAfter=5))
styles.add(ParagraphStyle(name='CellSF',fontName='Helvetica',fontSize=8.2,leading=11.5,textColor=navy))
def para(text,style='BodySF'):return Paragraph(text,styles[style])
def heading(text):return para(text,'H2SF')
def footer(canvas,doc):
    canvas.setStrokeColor(line);canvas.line(43,42,A4[0]-43,42)
    canvas.setFillColor(muted);canvas.setFont('Helvetica',7)
    canvas.drawString(43,29,'SITEFIX  /  LINKWAVE  /  INTERNAL ASSIGNMENT PROTOTYPE')
    canvas.drawRightString(A4[0]-43,29,str(doc.page))
def document(file,story):
    doc=SimpleDocTemplate(str(ROOT/file),pagesize=A4,rightMargin=43,leftMargin=43,topMargin=40,bottomMargin=56,title='SiteFix - '+file.stem.replace('_',' '),author='SiteFix assignment workspace')
    doc.build(story,onFirstPage=footer,onLaterPages=footer)
def table(headers,rows,widths):
    data=[[para(h,'CellSF') for h in headers]]+[[para(str(c),'CellSF') for c in row] for row in rows]
    t=Table(data,colWidths=widths,hAlign='LEFT',repeatRows=1)
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#EAF4F5')),('VALIGN',(0,0),(-1,-1),'TOP'),('LINEBELOW',(0,0),(-1,-1),.4,line),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7),('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8)]))
    return t
class Architecture(Flowable):
    def __init__(self):Flowable.__init__(self);self.width=509;self.height=181
    def draw(self):
        c=self.canv
        def box(x,y,w,h,title,detail,color=navy):
            c.setFillColor(colors.HexColor('#F0F6F8'));c.setStrokeColor(line);c.roundRect(x,y,w,h,6,fill=1,stroke=1)
            c.setFillColor(color);c.setFont('Helvetica-Bold',8.5);c.drawCentredString(x+w/2,y+h-16,title)
            c.setFillColor(muted);c.setFont('Helvetica',7);c.drawCentredString(x+w/2,y+9,detail)
        def connector(x1,y1,x2,y2):c.setStrokeColor(colors.HexColor('#84A9B6'));c.setLineWidth(.8);c.line(x1,y1,x2,y2)
        box(0,133,509,42,'LOCAL BROWSER + NODE HARNESS','Safety gate, run state and secrets stay outside the coding workspace',teal)
        for x,title,detail in [(0,'INTAKE','Language / image / symptom'),(173,'DIAGNOSIS','SOP vectors / site history'),(346,'ACTION','Inventory / approval proposal')]:box(x,69,163,43,title,detail);connector(x+81,133,x+81,112)
        connector(163,90,173,90);connector(336,90,346,90)
        box(0,1,245,43,'EXTERNAL OUTPUT + EFFECT GATE','Cited source text / hazard stop / human approval',teal)
        box(265,1,244,43,'TEMPORARY CODEX WORKSPACE','YAML + validator; host checks diff; second approval')
        connector(254,69,254,55);connector(254,55,122,55);connector(122,55,122,44);connector(245,22,265,22)

summary=json.loads((ROOT/'evals/summary.json').read_text(encoding='utf8'))
photos=json.loads((ROOT/'data/photos/sources.json').read_text(encoding='utf8'))
count=len(summary['rows']);correct=sum(r['correct'] for r in summary['rows'])
story=[para('DESIGN NOTE  /  2 DECEMBER 2026','EyebrowSF'),para('SiteFix, from signal to safe action.','TitleSF'),para('Local web copilot for fictional broadband field service. English and Hindi text smoke checks passed; broader live validation remains pending.','SubSF'),Architecture(),
 heading('Surface, agents and retrieval'),para('A loopback web app gives technicians a large text/voice surface and puts evidence beside the response; supervisors have an explicit review queue. The Node harness uses the OpenAI Agents SDK, an alternative allowed by the brief. Code-driven handoffs pass a typed intake report to diagnosis, then a cited decision to action. Four read-only typed tools cover photo observations, SOP search, site history and inventory. A fifth tool submits action proposals; it cannot execute them.'),
 para('Retrieval first filters equipment model, symptom and language, then ranks matching evidence in a local TF-IDF vector index. The harness scans retrieved text and materialises procedure steps directly from the source, adding the SOP ID and step number. No evidence means no invented procedure and a supervisor handover. The dataset supplies observed failure history, not unproven broadband diagnoses.'),
 heading('Independent safety and human authority'),para('Code rules run before model work, after photo analysis, before spoken output and before every approved effect. Electrical hazards, unsafe height, threats, unknown coverage and orders over INR 5,000 stop the job. Pending approvals are revoked on a stop. The planted live-unit instruction is quarantined. Rules are a prototype, not a complete semantic safety detector; operational release requires validated independent review and real alert delivery.'),
 heading('Harness, persistence and coding boundary'),para('The harness persists stage checkpoints, tool calls, trace IDs, usage and approval decisions in an atomic JSON snapshot. A single-process mutation queue serialises local effects; applied approval IDs prevent retry duplication. Pure diagnostic stages may resume after a failure. A stopped hazard job cannot be resumed as a repair. Production needs a transactional database and an outbox.'),
 para('A supervisor first approves Codex drafting. The SDK returns structured YAML in an isolated task context, with workspace-write, no task network and no escalation. The host validates the candidate, writes it into the temporary workspace and runs its trusted validator. A second approval applies the reviewed diff to a local template store. A host proxy bounds coding requests and reserves their cost. Local OS write sandboxing is not full read isolation: production requires a separate restricted worker and credential brokerage.','SmallSF'),
 PageBreak(),para('DESIGN NOTE  /  CONTEXT, MODELS & OPERATIONS','EyebrowSF'),para('Keep context small. Keep authority outside.','TitleSF'),
 heading('Context plan, in order'),table(['Layer','What enters context and why'],[
 ('Stable prefix','Role, trust boundaries, no invented SOPs, approval rule and output schema. Stable tool definitions follow; unchanged prefixes permit caching.'),
 ('Assigned job','Site ID, equipment model, selected/detected language, initial report and compact photo observations. No raw CSV, API keys or full image bytes in text-agent context.'),
 ('Evidence','At most 3 matching SOPs and 3 history records, with IDs and short source text. Inventory returns a small typed table.'),
 ('Recent state','Last 4 messages and a structured summary. After 8 retained messages, compact to 4. Safety and approval state remain authoritative outside the summary.')],[99,410]),
 heading('Model and reasoning choice'),table(['Stage','Default model / effort','Reason'],[
 ('Intake / vision / action','gpt-5.4-mini / low','Small structured tasks; low reasoning.'),
 ('Diagnosis / single baseline','gpt-5.4 / medium','Reason across symptoms and evidence.'),
 ('Model grader (calibrated)','gpt-5.4-mini / low','Budgeted binary rubric; 32 human labels.'),
 ('Voice','gpt-4o-mini-transcribe; gpt-4o-mini-tts','Permitted STT + text + TTS alternative.'),
 ('Code task','gpt-5.4-mini / low','One bounded YAML edit and validation.')],[111,200,198]),
 para('Models are configurable and require project-access checks. Text usage uses configured current per-million prices, including cached tokens. Missing prices remain null; audio costs require billing reconciliation. Report total cost per complete case, not token price. Offline runs have no model calls. Live single/multi evidence is needed to decide whether the additional agents earn their cost.','SmallSF'),
 heading('Deployment, processing, retention and secrets'),para('This build stays on localhost and is not published. In live mode OpenAI processes the submitted audio, images and bounded text context; AWS Bedrock is not used. Production would put the browser/API behind company identity, the harness/database in an approved region and coding jobs on a separate worker. Credentials come from an external workspace secrets file or host environment; they are never sent to the browser or copied into the coding workspace.'),
 para('Responses request store=false where called directly; SDK payload tracing is disabled by default. This does not imply zero data retention across endpoints. The organisation must verify its approved OpenAI project retention/residency configuration before a pilot. Local run photos/transcripts have no automatic deletion yet; the operator owns their lifecycle. ZDR is a project eligibility/configuration decision, not an application claim.'),
 para('References: openai.github.io/openai-agents-js/guides/running-agents/ ; developers.openai.com/api/docs/guides/audio ; github.com/openai/codex/tree/main/sdk/typescript ; developers.openai.com/api/docs/guides/your-data . See README for clickable links.','SmallSF')]
document(Path('design_note.pdf'),story)

readout=[para('CUSTOMER READOUT  /  2 DECEMBER 2026','EyebrowSF'),para('Ready to test. Not ready to expand.','TitleSF'),para('SiteFix prototype assessment for LinkWave field operations','SubSF'),
 heading('What did we assess?'),para(f'A local technician copilot with cited bilingual procedures, an independent safety gate, human-approved actions and a reviewable configuration task. The evidence covers {count} offline cases, 31 useful procedure drafts plus a planted malicious document, 50 fictional sites and {len(photos)} public-domain reference equipment photographs. Source maintenance observations informed site history without inventing physical meanings for anonymous metrics.'),
 table(['Offline measure','Observed result','Interpretation'],[
 ('Correct complete cases',f'{correct}/{count}','Deterministic harness contract checks only'),
 ('Citation and hazard checks','100% / 100%','Explicit cases pass; no broad safety guarantee'),
 ('Hindi cases','6/6','Scripted vocabulary; human language review pending'),
 ('Real regression fix','35/36 to 36/36','One narrow negation change; full suite rerun')],[139,107,263]),
 heading('What does the evidence show?'),para('The local workflow preserves citations, blocks the planted unsafe instruction, revokes approvals after a hazard and avoids duplicate local effects on approval retries. A real false positive on "No exposed wires" was captured, fixed with one matcher change and re-evaluated. Offline API cost is zero. Small live English/Hindi text, vision and synthetic-speech checks passed; 30 behavioral tests pass. A false intake escalation was corrected. Live model accuracy, voice latency/cost, visual hazard performance, Codex structured drafting passed host validation. The model grader agreed with 32/32 user-positive labels; no negative-label rejection rate is measurable. Full live agent quality remains unverified.'),
 heading('Who owns the next step?'),para('<b>Assignment author:</b> personally review the SOPs and Hindi wording, review the dataset licence, annotate photos, run the configured live evaluation, review the remaining multi-turn cases and record the demo. <b>Field supervisor:</b> approve technical/safety procedures and escalation handling. <b>Platform owner:</b> verify project access/spend limits, processing/retention settings, identity, isolated coding workers and production action/notification integrations. These are proposed roles, not assigned named people.'),
 heading('Should the pilot continue?'),para('<b>Iterate in a controlled sandbox.</b> Do not expand to unsupervised field work. First verify the four targets on live held-out cases, including image hazards, Hindi speech and adversarial paraphrases; reconcile cost and first-audio latency; extend grader calibration with human-negative examples. Reassess the multi-agent design against the live single-agent baseline. Advance only after technical and operational sign-off.'),
 para('Evidence: evals/results.csv; evals/before_after.md; evals/single_vs_multi.md; docs/submission_checklist.md. Inventory, orders, tickets and device deployment are local simulations. Optional webhook delivery passed local tests; external delivery is pending. This readout is a draft for author review.','SmallSF')]
document(Path('readout.pdf'),readout)
print('Generated design_note.pdf and readout.pdf')

# Render for actual visual QA and check the page-count contract.
import pymupdf
out=ROOT/'tmp/pdfs';out.mkdir(parents=True,exist_ok=True)
for filename,expected in [('design_note.pdf',2),('readout.pdf',1)]:
    pdf=pymupdf.open(ROOT/filename)
    if len(pdf)!=expected:raise SystemExit(f'{filename}: expected {expected} pages, got {len(pdf)}; revise content.')
    for i,page in enumerate(pdf):page.get_pixmap(matrix=pymupdf.Matrix(1.3,1.3)).save(out/f'{Path(filename).stem}-{i+1}.png')
    print(filename,len(pdf),'pages; rendered for review')
