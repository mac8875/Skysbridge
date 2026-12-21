from pathlib import Path
import re, shutil
root=Path('www')
for name in ('netlify','scripts','tests','docs'):
    shutil.rmtree(root/name,ignore_errors=True)
host='jmpqxbdfatenvuqlpzzj.supabase.co'
key='sb_publishable_bvL3VZ0yKl79OnHO0kUzHQ_b5wOjKRc'
for name in ('config.js','js/config.js'):
    (root/name).write_text(f'window.SKYSBRIDGE_CONFIG={{SUPABASE_URL:"https://{host}",SUPABASE_ANON_KEY:"{key}"}};')
vendor=Path('node_modules/@supabase/supabase-js/dist/umd/supabase.js')
assert vendor.is_file(), 'Missing pinned Supabase client'
shutil.copyfile(vendor,root/'js/supabase-test-client.js')
policy=f"""<meta http-equiv="Content-Security-Policy" content="default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://{host}; connect-src 'self' https://{host} wss://{host} blob: data:; form-action 'none'; frame-src 'none'; object-src 'none'; worker-src 'none'; base-uri 'self'">"""
for p in root.rglob('*.html'):
    s=p.read_text()
    s=re.sub(r'<script\b[^>]*src=["\x27]https://cdn\.jsdelivr\.net/npm/@supabase/supabase-js@2[^>]*>\s*</script>', '<script src="/js/supabase-test-client.js"></script>',s,flags=re.I)
    # No external active content or live site navigation from the closed-test app.
    s=re.sub(r'<script\b[^>]*src=["\x27]https?://[^>]*>\s*</script>','',s,flags=re.I)
    s=re.sub(r'(<a\b[^>]*\bhref=["\x27])https://(?:www\.)?skysbridge\.org/([^"\x27]*)',r'\1/\2',s,flags=re.I)
    s=re.sub(r'<link\b[^>]*rel=["\x27](?:canonical|alternate)["\x27][^>]*>', '',s,flags=re.I)
    s=re.sub(r'<meta\b[^>]*(?:property|name)=["\x27](?:og:|twitter:)[^"\x27]*["\x27][^>]*>', '',s,flags=re.I)
    s=re.sub(r'<script\b[^>]*type=["\x27]application/ld\+json["\x27][^>]*>.*?</script>', '',s,flags=re.I|re.S)
    s=re.sub(r'(<a\b[^>]*\bhref=["\x27])(?:https?://|mailto:|tel:)[^"\x27]*',r'\1#',s,flags=re.I)
    s=re.sub(r'<head\b[^>]*>',lambda m:m[0]+policy,s,count=1,flags=re.I)
    p.write_text(s)
for p in root.rglob('*.js'):
    if p.name=='supabase-test-client.js': continue
    s=p.read_text()
    s=s.replace('https://skysbridge.org','https://localhost')
    p.write_text(s)
# Always block navigations outside the bundled app and block subresources to production.
p=next(Path('android/app/src/main').rglob('MainActivity.java'))
s=p.read_text().replace('super.onCreate(savedInstanceState);','''super.onCreate(savedInstanceState);
        getBridge().getWebView().setWebViewClient(new com.getcapacitor.BridgeWebViewClient(getBridge()) {
            private boolean local(android.net.Uri uri) {
                return "https".equals(uri.getScheme()) && "localhost".equals(uri.getHost());
            }
            @Override public boolean shouldOverrideUrlLoading(android.webkit.WebView view, android.webkit.WebResourceRequest request) { return !local(request.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(android.webkit.WebView view, String url) { return !local(android.net.Uri.parse(url)); }
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(android.webkit.WebView view, android.webkit.WebResourceRequest request) {
                android.net.Uri uri=request.getUrl();
                if (local(uri) || ("https".equals(uri.getScheme()) && "jmpqxbdfatenvuqlpzzj.supabase.co".equals(uri.getHost()))) return super.shouldInterceptRequest(view,request);
                if ("https".equals(uri.getScheme()) || "http".equals(uri.getScheme())) return new android.webkit.WebResourceResponse("text/plain","UTF-8",new java.io.ByteArrayInputStream(new byte[0]));
                return super.shouldInterceptRequest(view, request);
            }
        });''')
assert 'shouldInterceptRequest' in s
p.write_text(s)
for p in root.rglob('*'):
    if p.is_file() and p.suffix.lower() in ['.html','.js','.json','.mjs','.css']:
        assert 'urlnadzbsccvtvijgyrs' not in p.read_text(),p
for suffix in ('','-de','-es','-fr','-pt'):
    p=root/('index'+suffix+'.html')
    s=p.read_text()
    assert 'supabase-test-client.js' in s and 'id="roomList"' in s and 'id="postForm"' in s,p
print('Isolated test backend and five local app pages verified.')
