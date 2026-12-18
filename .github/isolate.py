import json,re,shutil
from pathlib import Path
root=Path('www')
ref='jmpqxbdfatenvuqlpzzj'
host='https://'+ref+'.supabase.co'
key='sb_publishable_bvL3VZ0yKl79OnHO0kUzHQ_b5wOjKRc'
assert key.startswith('sb_publishable_')
cfg=Path('capacitor.config.json')
c=json.loads(cfg.read_text())
c.update(appName="Sky Test",server={"hostname":"sandbox.localhost","androidScheme":"https"})
cfg.write_text(json.dumps(c))
for name in ['netlify','scripts','docs']:
    shutil.rmtree(root/name,ignore_errors=True)
for name in ['config.js','sitemap.xml','CNAME','_headers','netlify.toml','apply-update.js']:
    (root/name).unlink(missing_ok=True)
js=root/'js/config.js'
js.write_text('window.SKYSBRIDGE_CONFIG=Object.freeze('+json.dumps(dict(SUPABASE_URL=host,SUPABASE_ANON_KEY=key))+');\n')
guard="""<meta http-equiv="Content-Security-Policy" content="connect-src 'self' """+host+""" wss://"""+ref+""".supabase.co; form-action 'none'; object-src 'none'; base-uri 'self'; frame-src 'none'; img-src 'self' blob: data: """+host+"""; media-src 'self' blob: data:">
<style>body::after{content:'TEST · SANDBOX';position:fixed;bottom:env(safe-area-inset-bottom,0px);left:50%;transform:translateX(-50%);z-index:2147483647;color:#ffe2a1;background:#092032ed;border:1px solid #b79253;border-radius:10px;padding:3px 10px;font:600 11px sans-serif;pointer-events:none;white-space:nowrap}[data-star="sky"],a[href^="mailto:"],a[data-web-download-link],a[href*="skys-story"],[data-leo-constellation]{display:none!important}</style>
<script>
document.addEventListener('click',function(e){const a=e.target.closest('a');if(a&&(!['https:','http:'].includes(a.protocol)||a.origin!==location.origin||a.href.includes('skys-story'))){e.preventDefault();e.stopImmediatePropagation()}},true);
window.open=()=>null;
const sandboxFetch=window.fetch.bind(window);
window.fetch=(input,init)=>{
 const u=new URL(input.url||input,location.href);
 if(u.origin!==location.origin && (u.origin!=='"""+host+"""'||/^\\/(functions\\/|auth\\/v1\\/(signup|otp|recover|invite|magiclink|resend|authorize))/.test(u.pathname)))return Promise.reject(new Error('Sandbox only'));
 return sandboxFetch(input,init)
};
</script>"""
for p in root.rglob('*'):
    if not p.is_file(): continue
    if p.suffix in ('.html','.js','.json','.css','.xml','.svg'):
        t=p.read_text()
        t=t.replace('https://skysbridge.org','https://sandbox.localhost').replace('https://www.skysbridge.org','https://sandbox.localhost')
        if p.suffix=='.html':
            t=re.sub(r'(<head\b[^>]*>)',lambda m:m[1]+guard,t,count=1,flags=re.I)
            t=re.sub(r'<button\b[^>]*data-star="sky".*?</button>','',t,flags=re.S)
        if p.name.startswith('app') and 'signInWithPassword' in t:
            t=t.replace('const email = values.get("email");','const email = values.get("email"); if(mode!=="login" || !/^tester[0-9]+@example[.]invalid$/i.test(email)){setStatus(status,"TEST · Sandbox login only", "error");return;}')
        p.write_text(t)
    assert b'urlnadzbsccvtvijgyrs' not in p.read_bytes(),str(p)
assert ref in js.read_text()
