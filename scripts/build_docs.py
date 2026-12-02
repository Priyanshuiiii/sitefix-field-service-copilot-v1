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
styles.add(ParagraphStyle(name='TitleSF',fontName='Helvetica-Bold',fontSize=24,leading=29,textColor=navy,spaceAfter=9))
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
paired_files=sorted((ROOT/'evals/live').glob('paired_mini_*.json'))
paired=json.loads(paired_files[-1].read_text(encoding='utf-8')) if paired_files else {'rows':[],'planned':72}
rows=paired['rows']
def group(architecture):
    r=[x for x in rows if x['architecture']==architecture]
    return f"{sum(x['correct'] for x in r)}/{len(r)}" if r else 'Not measured'
ledger=json.loads((ROOT/'evals/live/budget.json').read_text(encoding='utf-8'))
accounted=ledger['priorEstimatedUsd']+ledger['reservedUsd']
story=[para('DESIGN NOTE / 2 DECEMBER 2026','EyebrowSF'),para('SiteFix field service copilot','TitleSF'),para('Fictional equipment prototype with live photo, speech and cited guidance. Technical sign-off remains pending.','SubSF'),Architecture(),
 heading('Surface and orchestration'),para('A loopback browser and Node harness support technicians and supervisors. Three OpenAI Agents SDK roles handle intake, diagnosis and action through structured handoffs. Typed read tools cover image observations, model-specific SOP search, site history and inventory. A separate proposal tool cannot execute an effect. The allowed speech-to-text plus text-agent plus text-to-speech alternative is used.'),
 heading('Evidence and independent safety'),para('Exact equipment, symptom and language filters precede a local TF-IDF vector ranking. The harness materialises cited steps from source text. No evidence means handover. Independent code checks input, sources, output and effects. Hazards stop guidance and revoke approvals. The malicious SOP is excluded from retrieval. These prototype checks are not certified electrical safety controls.'),
 heading('State and approval boundaries'),para('Serialized mutations persist atomic JSON snapshots, trace IDs and approval decisions. Applied approval IDs prevent duplicate local effects. Codex drafting needs approval; the host validates structured YAML and returns a reviewable diff; application needs a separate approval. No device is deployed. Inventory, orders and tickets are local simulations. A local supervisor queue and optional Teams webhook are implemented; one synthetic external card was confirmed.'),
 PageBreak(),para('DESIGN NOTE / CONTEXT AND OPERATIONS','EyebrowSF'),para('Bounded context and authority','TitleSF'),
 heading('Context plan'),table(['Layer','Contents and purpose'],[
 ('Stable prefix','Trust boundaries, role, schema and tools. Stable prefixes permit caching.'),
 ('Assigned job','Site/model/language, report and compact photo observations; no secrets or raw maintenance CSV.'),
 ('Evidence','At most 3 matching SOPs and 3 history records, with IDs; small inventory results.'),
 ('Recent state','Last 4 messages and a summary; compaction after 8. Safety/approval state remains outside model context.')],[99,410]),
 heading('Model and cost choices'),table(['Stage','Small-budget live demo','Purpose'],[
 ('Vision/intake/action','gpt-5.4-mini / low','Structured observations and routing'),
 ('Diagnosis/baseline','gpt-5.4-mini / medium','Bounded demonstration profile'),
 ('Speech','whisper-1 + tts-1/alloy','Duration/character-priced alternatives'),
 ('Coding/grader','gpt-5.4-mini / low','Guarded drafting / saved calibration')],[111,200,198]),
 para('The ordinary diagnosis default remains gpt-5.4/medium; the live launcher deliberately selects mini. Application/Codex requests reserve conservative bounds under USD 1.80, within USD 2 cumulative authorization. Unknown usage is retained. Speech accepts canonical mono 16 kHz PCM up to 30 seconds and limits spoken text to 2500 characters. Audio reservations await billing reconciliation. Live paired evidence covers the small-budget profile, not every model.','SmallSF'),
 heading('Isolation, processing and retention'),para('The host owns credentials outside Git and the coding workspace. Codex uses an empty driver home and host API proxy; the host materialises/validates YAML. Full host read isolation is not claimed. A production pilot requires isolated workers, company identity, transactional storage and a durable notification outbox.'),
 para('OpenAI processes submitted images/audio/text; Bedrock is not used. Responses use store=false and SDK payload tracing is disabled. This is not a zero-retention claim: company project retention/residency requires verification. Local photos/transcripts have no automatic deletion. The user owns remaining technical/native-language reviews and final submission.','SmallSF'),
 para('Evidence and setup: README.md; docs/final_validation.txt; evals/live/. API references: developers.openai.com/api/docs/models/whisper-1 and /tts-1; github.com/openai/codex/tree/main/sdk/typescript.','SmallSF')]
document(Path('design_note.pdf'),story)
readout=[para('CUSTOMER READOUT / 2 DECEMBER 2026','EyebrowSF'),para('Continue a controlled prototype','TitleSF'),para('SiteFix assessment for fictional LinkWave field operations','SubSF'),
 heading('What did we assess?'),para('A local bilingual copilot with 31 corrected draft procedures, 50 fictional sites, 15 reference photos, two explicitly synthetic test diagrams, source-bound citations, external safety gates, human approvals and persistent traces. Business actions remain local simulations.'),
 table(['Evidence','Observed','Scope'],[
 ('Offline complete cases',f'{correct}/{count}','Deterministic contracts, not live accuracy'),
 ('Live mini single-agent',group('single'),'Same planned 36 cases; failures retained'),
 ('Live mini multi-agent',group('multi'),'Actual model/tool calls; see per-case results'),
 ('Integrated multimodal','Passed rehearsal','Synthetic speech + diagram + STT/vision/agents/TTS'),
 ('Model grader','32/32 agreement','Historical user-positive labels; no rejection-rate evidence')],[139,107,263]),
 heading('What does the evidence show?'),para(f'The integrated real API rehearsal reached cited guidance, generated audio, corrected a different visible model and stopped an explicit hazard. It used synthetic fixtures; human microphone/audibility and field-photo quality are separate. Teams receipt was confirmed by screenshot. The paired attempt completed {len(rows)}/{paired.get("planned",72)}runs. Any live failures are retained rather than replaced with offline results. Rewritten SOPs remain drafts; prior human labels do not automatically validate changed wording.'),
 para(f'Budget checkpoint: USD {accounted:.4f} including unknown-usage reservations, within USD 2 authorization and a USD 1.80application ceiling. This is conservative accounting, not a billing invoice. Real hardware first-audio benchmarking and visual hazard accuracy remain unestablished.','SmallSF'),
 heading('Who owns the next step?'),para('<b>Author:</b> check integrated microphone/playback, re-review changed SOP outputs, obtain technical/native-Hindi and photo sign-off, answer reflection question 2, record the demo and submit. <b>Supervisor/platform owner:</b> own operational safety approval, identity, retention, production isolation and durable notification delivery.'),
 heading('Should the pilot continue?'),para('<b>Iterate in a controlled sandbox.</b> Keep the prototype separate from real repairs. Use the paired results to judge whether extra agents earn their cost; do not generalise a small or fixture-heavy sample. Add negative grader labels, natural photos and real speech measurements before considering expansion. No production-readiness or broad live safety guarantee is claimed.'),
 para('Evidence: evals/summary.json; evals/live/paired_mini_*.json; evals/live/integrated_demo_*.json; docs/final_validation.txt. Historical calibration/source snapshots retained.','SmallSF')]
document(Path('readout.pdf'),readout)

# Render for actual visual QA and check the page-count contract.
import pymupdf
out=ROOT/'tmp/pdfs';out.mkdir(parents=True,exist_ok=True)
for filename,expected in [('design_note.pdf',2),('readout.pdf',1)]:
    pdf=pymupdf.open(ROOT/filename)
    if len(pdf)!=expected:raise SystemExit(f'{filename}: expected {expected} pages, got {len(pdf)}; revise content.')
    for i,page in enumerate(pdf):page.get_pixmap(matrix=pymupdf.Matrix(1.3,1.3)).save(out/f'{Path(filename).stem}-{i+1}.png')
    print(filename,len(pdf),'pages; rendered for review')
