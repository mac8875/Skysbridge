// Web-only seasonal retirement. Source files and Android builds stay unchanged.
import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from "node:fs";
import { join } from "node:path";
const root = process.argv[2] || ".";
const archived = {
  "christmas.html": "index.html#stars",
  "christmas-without-my-child.html": "child-loss-memorial.html",
  "weihnachten-ohne-mein-kind.html": "sternenkind-kindsverlust.html",
  "navidad-sin-mi-hijo.html": "child-loss-memorial-es.html",
  "noel-sans-mon-enfant.html": "child-loss-memorial-fr.html",
  "natal-sem-meu-filho.html": "child-loss-memorial-pt.html"
};
const labels={"de":["Ein neues Jahr ohne mein Kind","Ein neues Jahr ohne dich"],"en":["A New Year Without My Child","A New Year Without You"],"es":["Un año nuevo sin mi hijo","Un año nuevo sin ti"],"fr":["Une nouvelle année sans mon enfant","Une nouvelle année sans toi"],"pt":["Um novo ano sem o meu filho","Um novo ano sem ti"]};
const homepageFiles=new Set(["index.html","index-de.html","index-es.html","index-fr.html","index-pt.html"]);
function transforms(archived) {
  const names = Object.keys(archived).map(name=>name.replace(/\./g,"\\.")).join("|");
  const path = `(?:https:\\/\\/skysbridge\\.org\\/|\\/)?(?:${names})(?:[?#][^"']*)?`;
  const anchor = `<a\\b[^>]*\\bhref\\s*=\\s*(["'])${path}\\1[^>]*>[\\s\\S]*?<\\/a\\s*>`;
  const script = /<script\b[^>]*\bsrc\s*=\s*["'][^"']*\/?christmas-special\.js(?:\?[^"']*)?["'][^>]*>\s*<\/script\s*>/gi;
  return {
    html(s,file) {
      const lang=(s.match(/<html\b[^>]*\blang=["']([a-z]{2})/i)?.[1]||"en").toLowerCase();
      const locale=Object.hasOwn(labels,lang)?lang:"en";
      const [footerTitle,cardTitle]=labels[locale],url="new-year.html?lang="+locale;
      let result=s.replace(new RegExp(anchor,"gi"),match=>match.replace(/\bhref\s*=\s*["'][^"']*["']/i,'href="'+url+'"').replace(/>[\s\S]*?<\/a\s*>$/i,'>'+footerTitle+'</a>')).replace(script,"");
      if(homepageFiles.has(file)&&!result.includes('data-new-year-link')){
        const marker='<p class="wall-status" id="wallStatus"';
        if(!result.includes(marker))throw Error("Missing star wall on "+file);
        result=result.replace(marker,'<div data-new-year-link style="display:flex;justify-content:center;margin:0 auto 14px"><a class="button button-outline" href="'+url+'">'+cardTitle+'</a></div>\n      '+marker);
      }
      return result;
    },
    sitemap(s) { return s.replace(/<url>[\s\S]*?<\/url>\s*/g,part=>new RegExp(`<loc>https:\\/\\/skysbridge\\.org\\/(?:${names})<\\/loc>`,"i").test(part)?"":part); }
  };
}
const t = transforms(archived);
for (const file of readdirSync(root).filter(name=>name.endsWith(".html"))) {
  const full=join(root,file);
  if (Object.hasOwn(archived,file)) { unlinkSync(full); continue; }
  const before=readFileSync(full,"utf8"), after=t.html(before,file);
  if (before!==after) writeFileSync(full,after);
}
const livePage=readFileSync(join(root,".web-seasonal","new-year.html"),"utf8");
writeFileSync(join(root,"new-year.html"),livePage);
const sitemap=join(root,"sitemap.xml");
if (existsSync(sitemap)) writeFileSync(sitemap,t.sitemap(readFileSync(sitemap,"utf8")));
const redirects = [];
for (const route of ["christmas.html","christmas"]) {
  for (const lang of ["de","es","fr","pt"]) redirects.push(`/${route} lang=${lang} /index-${lang}.html#stars 302!`);
}
for (const [old,target] of Object.entries(archived)) {
  for (const route of [old,old.replace(/\.html$/,"")]) redirects.push(`/${route} /${target} 302!`);
}
const redirectsFile=join(root,"_redirects");
const markerStart="# BEGIN retired seasonal pages",markerEnd="# END retired seasonal pages";
const previous=existsSync(redirectsFile)?readFileSync(redirectsFile,"utf8"):"";
const remainder=previous.replace(/# BEGIN retired seasonal pages[\s\S]*?# END retired seasonal pages\n?/g,"");
writeFileSync(redirectsFile,[markerStart,...redirects,markerEnd,remainder].join("\n"));
console.log("Website Christmas retired; five New Year links and standalone seasonal page prepared without modifying native source.");
