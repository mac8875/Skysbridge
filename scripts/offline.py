from pathlib import Path
import re, shutil
root=Path('www')
for d in ['netlify','scripts','tests']:
 shutil.rmtree(root/d,ignore_errors=True)
for path in ['config.js','js/config.js']:
 (root/path).write_text("window.SKYSBRIDGE_CONFIG={SUPABASE_URL:'https://offline.invalid',SUPABASE_ANON_KEY:'local-demo'};")
shutil.copyfile('scripts/local-demo.js',root/'local-demo.js')
policy="""<meta http-equiv="Content-Security-Policy" content="default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data:; form-action 'none'; frame-src 'none'; object-src 'none'; worker-src 'none'; base-uri 'self'"><script src="/local-demo.js"></script>"""
for p in root.rglob('*.html'):
 s=p.read_text()
 s=re.sub(r'<script\b[^>]*src=["\x27]https?://[^>]*>\s*</script>', '',s,flags=re.I)
 s=re.sub(r'<head\b[^>]*>',lambda m:m[0]+policy,s,count=1,flags=re.I)
 p.write_text(s)
for p in root.rglob('*'):
 if p.is_file() and p.suffix in ['.html','.js','.json','.mjs']:
  assert 'urlnadzbsccvtvijgyrs' not in p.read_text(),p
for suffix in ['','-de','-es','-pt','-fr']:
 s=(root/('index'+suffix+'.html')).read_text()
 assert 'sb-request' in s and 'local-demo.js' in s and 'room-private-replies.js' in s,suffix
manifest=Path('android/app/src/main/AndroidManifest.xml')
s=manifest.read_text().replace('<manifest ','<manifest xmlns:tools="http://schemas.android.com/tools" ',1)
s=re.sub(r'<uses-permission[^>]*android.permission.INTERNET[^>]*/>', '<uses-permission android:name="android.permission.INTERNET" tools:node="remove"/>',s)
assert 'tools:node="remove"' in s
manifest.write_text(s)
p=next(Path('android/app/src/main').rglob('MainActivity.java'))
s=p.read_text().replace('super.onCreate(savedInstanceState);','''super.onCreate(savedInstanceState);
        getBridge().getWebView().getSettings().setBlockNetworkLoads(true);
        getBridge().getWebView().setWebViewClient(new com.getcapacitor.BridgeWebViewClient(getBridge()) {
            private boolean external(android.net.Uri uri) {
                return !"https".equals(uri.getScheme()) || !"localhost".equals(uri.getHost());
            }
            @Override public boolean shouldOverrideUrlLoading(android.webkit.WebView view, android.webkit.WebResourceRequest request) { return external(request.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(android.webkit.WebView view, String url) { return external(android.net.Uri.parse(url)); }
        });''')
assert 'setBlockNetworkLoads' in s
p.write_text(s)
