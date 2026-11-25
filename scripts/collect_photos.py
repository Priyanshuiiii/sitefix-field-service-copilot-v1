"""Download distinct public-domain/CC0 equipment photographs with provenance.
Only Wikimedia file-level licence metadata is accepted, never page-footer CC0.
Fail with the real collected count if fewer than 15 eligible images are available.
"""
import hashlib, html, json, re, time, urllib.parse, urllib.request
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
DEST=ROOT/'data/photos';DEST.mkdir(parents=True,exist_ok=True)
UA={'User-Agent':'SiteFix-Educational-Assignment/1.0 (public-domain equipment photo collection)'}
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers=UA),timeout=40) as r:
        data=r.read(15_000_001)
        if len(data)>15_000_000: raise ValueError('Image exceeds 15MB')
        return data
def clean(text): return html.unescape(re.sub('<[^>]+>','',text or '')).strip()
manifest_file=DEST/'sources.json'
manifest=json.loads(manifest_file.read_text(encoding='utf-8')) if manifest_file.exists() else []
seen={p['sha256'] for p in manifest}
titles={p['title'] for p in manifest}
queries=['router','network switch','fibre optic cable','power supply unit','ethernet cable','UPS battery']
for term in queries:
    if len(manifest)>=15: break
    params={'action':'query','format':'json','generator':'search','gsrsearch':f'{term} filetype:bitmap',
      'gsrnamespace':6,'gsrlimit':50,'prop':'imageinfo','iiprop':'url|extmetadata|size|mime','iiurlwidth':960}
    try:
        response=json.loads(get('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(params)))
        for page in response.get('query',{}).get('pages',{}).values():
            if len(manifest)>=15: break
            if page['title'] in titles: continue
            info=page.get('imageinfo',[{}])[0];meta=info.get('extmetadata',{})
            value=lambda key:clean(meta.get(key,{}).get('value',''))
            licence=value('LicenseShortName')
            if licence not in ('CC0','Public domain','CC0 1.0','PD'): continue
            description=value('ImageDescription')
            if re.search(r'diagram|schematic|screenshot|vector|logo|icon|plaque|woodwork|wood router|cnc|ExtravaLANza|student rooms|Antique Siemens|Nintendo|game console',page['title']+' '+description,re.I): continue
            if info.get('mime') not in ('image/jpeg','image/png') or info.get('width',0)<300 or info.get('size',0)>15_000_000: continue
            try:
                download=info.get('thumburl',info['url'])
                raw=get(download);sha=hashlib.sha256(raw).hexdigest()
                if sha in seen: continue
                if not(raw.startswith(b'\xff\xd8\xff') or raw.startswith(b'\x89PNG')): continue
                number=max([int(p['id'].split('-')[1]) for p in manifest]+[0])+1
                file=f'equipment-{number:02d}.'+('jpg' if info['mime']=='image/jpeg' else 'png')
                (DEST/file).write_bytes(raw)
                manifest.append({'id':f'PHOTO-{number:02d}','file':file,'title':page['title'],'description':description[:1500],
                  'sourcePage':info.get('descriptionurl'),'originalUrl':info['url'],'downloadUrl':download,'author':value('Artist'),'license':licence,'licenseUrl':value('LicenseUrl'),
                  'sha256':sha,'retrieved':'2026-11-25','reviewStatus':'Source metadata verified; photo relevance and visible conditions need human review.','use':'Reference equipment photograph, not labelled as fictional LinkWave hardware.'})
                seen.add(sha);titles.add(page['title']);print(file,page['title'],licence,flush=True)
                manifest_file.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
                time.sleep(2)
            except urllib.error.HTTPError as e:
                print('Skip image:',str(e),flush=True)
                if e.code==429:
                    print('Server rate limit: stopping downloads. Retry later; existing files retained.',flush=True)
                    raise SystemExit(1)
            except Exception as e: print('Skip image:',str(e),flush=True)
    except Exception as e: print('Search failed:',term,str(e),flush=True)
manifest_file.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
print(f'Collected {len(manifest)}/15 distinct photographs.')
if len(manifest)<15: raise SystemExit(1)
