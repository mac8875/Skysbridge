import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
const notes={
de:'Wir zählen öffentliche Seitenaufrufe nach Stunde, Land, ungefährer Region, Seitenkategorie und Zugriffsquelle für 30 Tage. Die Statistik enthält keine IP-Adressen, Kontokennungen oder privaten Inhalte. Nach erkannter Admin-Anmeldung wird dieser Browser lokal von der Zählung ausgenommen.',
en:'We count public page views by hour, country, approximate region, page category and source for 30 days. Statistics contain no IP addresses, account IDs or private content. A local preference excludes browsers after an administrator signs in.',
es:'Contamos visitas públicas por hora, país, región aproximada, categoría y origen durante 30 días, sin IP, identificadores de cuenta ni contenido privado. Una preferencia local excluye el navegador tras reconocer al administrador.',
fr:'Nous comptons les pages publiques vues par heure, pays, région approximative, catégorie et source pendant 30 jours, sans adresse IP, identifiant de compte ni contenu privé. Un réglage local exclut le navigateur après identification de l’administrateur.',
pt:'Contamos visualizações públicas por hora, país, região aproximada, categoria e origem durante 30 dias, sem IP, identificadores de conta ou conteúdo privado. Uma preferência local exclui o navegador após identificar o administrador.'}
for(const file of readdirSync('.')){
 if(!/^(index|privacy|virtual-lantern|virtuelle-laterne|farol-virtual|lanterne-virtuelle|lanterna-virtual|virtual-memorial-candle|virtuelle-gedenkkerze|vela-virtual|bougie-virtuelle|how-it-works|skys-story|child-loss-memorial|sternenkind-kindsverlust|worldwide-candle-lighting|community-guidelines|professional-help)(-(de|es|fr|pt))?\.html$/.test(file))continue
 let html=readFileSync(file,'utf8')
 if(html.includes('js/traffic.js'))continue
 if(file.startsWith('privacy')) html=html.replace('</main>','<p>'+notes[file.match(/-(..)\.html$/)?.[1]||'en']+'</p></main>')
 writeFileSync(file,html.replace('</body>','<script defer src="/js/traffic.js?v=1"></script></body>'))
}