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
    # Keep only the service contact mailto. All external sites and phone links
    # remain unavailable in the isolated test; do not render dead CTA buttons.
    def restrict_link(m):
        opening, url, closing = m.groups()
        if re.fullmatch(r'mailto:together@skysbridge\.org(?:\?subject=[A-Za-z0-9%._~-]+)?', url, re.I):
            return opening + url + closing
        return opening + '#' + closing.replace('>', ' hidden aria-hidden="true">', 1)
    s=re.sub(r'(<a\b[^>]*\bhref=["\x27])((?:https?://|mailto:|tel:|//)[^"\x27]*)(["\x27][^>]*>)', restrict_link,s,flags=re.I)
    if p.name.startswith("privacy"):
        suffix=p.stem[len("privacy"):]
        note={
            "": "Closed-test accounts use fictional identifiers. If the registered address cannot receive email, send your deletion request from your contact email, include only your fictional test login name, and identify it as a closed-test account. Never send passwords or personal memorial content.",
            "-de": "Konten im geschlossenen Test verwenden fiktive Kennungen. Falls die registrierte Adresse keine E-Mails empfangen kann, sende deine Löschanfrage von deiner Kontaktadresse und nenne nur die fiktive Testkennung. Gib an, dass es ein Testkonto ist. Sende niemals Passwörter oder persönliche Gedenkinhalte.",
            "-es": "Las cuentas de prueba cerrada usan identificadores ficticios. Si la dirección registrada no puede recibir correo, envía la solicitud desde tu dirección de contacto e indica solo el identificador ficticio de la cuenta de prueba. Nunca envíes contraseñas ni recuerdos personales.",
            "-fr": "Les comptes du test fermé utilisent des identifiants fictifs. Si l’adresse enregistrée ne peut pas recevoir de courriel, envoyez la demande depuis votre adresse de contact, indiquez uniquement l’identifiant fictif du compte de test et précisez qu’il s’agit d’un compte de test. N’envoyez jamais de mot de passe ni de souvenir personnel.",
            "-pt": "As contas do teste fechado usam identificadores fictícios. Se o endereço registado não puder receber e-mails, envie o pedido a partir do seu endereço de contacto e indique apenas o identificador fictício da conta de teste. Nunca envie palavras-passe ou memórias pessoais."
        }.get(suffix)
        if note:
            s,n=re.subn(r'(<h2\b[^>]*id="account-deletion"[^>]*>.*?</h2>)',lambda m:m[0]+'<p role="note">'+note+'</p>',s,count=1,flags=re.I|re.S)
            assert n==1,p
    if p.name.startswith("professional-help"):
        suffix=p.stem[len("professional-help"):]
        note={
            "": "Directory preview for closed testing only. External links are not available in this edition. Please use fictional data.",
            "-de": "Verzeichnisvorschau nur für den geschlossenen Test. Externe Links sind in dieser Version nicht verfügbar. Bitte verwende fiktive Daten.",
            "-es": "Vista previa del directorio solo para pruebas cerradas. Los enlaces externos no están disponibles en esta versión. Usa datos ficticios.",
            "-fr": "Aperçu du répertoire réservé au test fermé. Les liens externes ne sont pas disponibles dans cette version. Utilisez des données fictives.",
            "-pt": "Pré-visualização do diretório apenas para o teste fechado. Os links externos não estão disponíveis nesta versão. Use dados fictícios."
        }.get(suffix)
        if note:
            s,n=re.subn(r'<main\b[^>]*>',lambda m: m[0]+'<p role="note" style="text-align:center;margin:1rem auto;max-width:44rem;padding:1rem">'+note+'</p>',s,count=1,flags=re.I)
            assert n==1,p
    s=re.sub(r'<head\b[^>]*>',lambda m:m[0]+policy+'<style>[hidden]{display:none!important}</style>',s,count=1,flags=re.I)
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
            // Only a deliberate tap on the official contact address opens an
            // email composer. Never pass arbitrary addresses, bodies, or URLs.
            private boolean navigate(android.net.Uri uri) {
                if (local(uri)) return false;
                if ("mailto".equalsIgnoreCase(uri.getScheme()) &&
                    uri.getSchemeSpecificPart() != null &&
                    (uri.getSchemeSpecificPart().equalsIgnoreCase("together@skysbridge.org") ||
                     uri.getSchemeSpecificPart().toLowerCase(java.util.Locale.ROOT).startsWith("together@skysbridge.org?subject="))) {
                    android.content.Intent intent = new android.content.Intent(android.content.Intent.ACTION_SENDTO,
                        android.net.Uri.parse("mailto:together@skysbridge.org"));
                    intent.putExtra(android.content.Intent.EXTRA_SUBJECT, "Sky's Bridge – account, data or contact request");
                    try { MainActivity.this.startActivity(intent); }
                    catch (android.content.ActivityNotFoundException ex) {
                        android.widget.Toast.makeText(MainActivity.this, "together@skysbridge.org", android.widget.Toast.LENGTH_LONG).show();
                    }
                }
                return true;
            }
            @Override public boolean shouldOverrideUrlLoading(android.webkit.WebView view, android.webkit.WebResourceRequest request) {
                return !request.isForMainFrame() || navigate(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(android.webkit.WebView view, String url) { return navigate(android.net.Uri.parse(url)); }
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
    privacy=(root/('privacy'+suffix+'.html')).read_text()
    assert re.search(r'href="mailto:together@skysbridge\.org\?subject=',privacy), ('deletion email disabled',suffix)
    assert re.search(r'id="account-deletion"',privacy), ('deletion instructions missing',suffix)
print('Isolated test backend, deletion contact and five local app pages verified.')
