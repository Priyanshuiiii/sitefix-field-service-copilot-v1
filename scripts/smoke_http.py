"""Exercise an already-running DEMO server's local business flow.
Creates synthetic run/order/ticket records. Never run against production adapters.
"""
import json, urllib.request, urllib.error
BASE='http://127.0.0.1:3000'
def req(path,data=None,headers=None):
    h={'Content-Type':'application/json','x-sitefix-client':'local-ui'};h.update(headers or {})
    try:
        r=urllib.request.urlopen(urllib.request.Request(BASE+path,data=json.dumps(data).encode() if data is not None else None,headers=h),timeout=30)
        return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code!=403:print(path,e.code,e.read().decode(),flush=True)
        raise
assert req('/api/health')['mode']=='demo','Only use this script against the labelled demo adapter.'
r=req('/api/runs',{'text':'Red LOS light with bent fibre cable','siteId':'2231','model':'LW-R100','language':'en'})
assert r['sopId']=='SOP-FIB-01';rid=r['id']
a=req(f'/api/runs/{rid}/actions',{'type':'order_part','partId':'PATCH-SC','quantity':1});assert a['status']=='pending'
d=req('/api/approvals/'+a['id'],{'approve':True});assert d['status']=='approved'
assert req('/api/approvals/'+a['id'],{'approve':True})['status']=='approved'
assert req(f'/api/runs/{rid}/speech-text',{})['text'].startswith('SOP-FIB-01')
a2=req(f'/api/runs/{rid}/actions',{'type':'update_ticket','note':'Diagnostic draft; work not yet performed'})
stopped=req(f'/api/runs/{rid}/messages',{'text':'Exposed wires are visible'})
assert stopped['escalated'] and not stopped['steps']
assert req('/api/approvals/'+a2['id'],{'approve':True})['status']=='revoked'
assert req(f'/api/runs/{rid}/speech-text',{})['text'].startswith('Stop work')
w=req('/api/runs',{'text':'WiFi disconnects','siteId':'2231','model':'LW-R100','language':'en'})
a=req(f"/api/runs/{w['id']}/actions",{'type':'propose_config_change','template':'LW-R100','channel':6})
d=req('/api/approvals/'+a['id'],{'approve':True});assert d['result']['hostValidated']
apply=next(x for x in req('/api/approvals') if x['action'].get('proposalId')==a['id'])
assert req('/api/approvals/'+apply['id'],{'approve':True})['status']=='approved'
for headers in [{'Origin':'https://untrusted.example'},{'Host':'untrusted.example'}]:
    try:req('/api/health',headers=headers);raise AssertionError('Cross-origin guard missing')
    except urllib.error.HTTPError as e:assert e.code==403
print('HTTP smoke passed: diagnosis, approval, replay, hazard revocation, gated speech, Codex demo diff/application, origin/host guards.')
