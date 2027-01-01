// Web-only seasonal retirement. Source files and Android builds stay unchanged.
import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from "node:fs";
import { join } from "node:path";
const root = process.argv[2] || ".";
const archived = {
  "new-year.html": "index.html#stars",
  "christmas.html": "index.html#stars",
  "christmas-without-my-child.html": "child-loss-memorial.html",
  "weihnachten-ohne-mein-kind.html": "sternenkind-kindsverlust.html",
  "navidad-sin-mi-hijo.html": "child-loss-memorial-es.html",
  "noel-sans-mon-enfant.html": "child-loss-memorial-fr.html",
  "natal-sem-meu-filho.html": "child-loss-memorial-pt.html"
};
function transforms(archived) {
  const names = Object.keys(archived).map(name=>name.replace(/\./g,"\\.")).join("|");
  const path = `(?:https:\\/\\/skysbridge\\.org\\/|\\/)?(?:${names})(?:[?#][^"']*)?`;
  const anchor = `<a\\b[^>]*\\bhref\\s*=\\s*(["'])${path}\\1[^>]*>[\\s\\S]*?<\\/a\\s*>`;
  const script = /<script\b[^>]*\bsrc\s*=\s*["'][^"']*\/?christmas-special\.js(?:\?[^"']*)?["'][^>]*>\s*<\/script\s*>/gi;
  return {
    html(s,file) {
      const lang=(s.match(/<html\b[^>]*\blang=["']([a-z]{2})/i)?.[1]||"en").toLowerCase();
      const locale=["en","de","es","fr","pt"].includes(lang)?lang:"en";
      const footerTitle="Sky’s Light",url="skys-light.html?lang="+locale;
      const cleaned=s.replace(/<div data-new-year-link\b[^>]*>[\s\S]*?<\/div>/gi,"")
        .replace(/<p>\s*<a data-new-year-article\b[^>]*>[\s\S]*?<\/a>\s*<\/p>/gi,"")
        .replace(/<a class="sb-new-year"[^>]*>[\s\S]*?<\/a>/gi,"");
      let result=cleaned.replace(new RegExp(anchor,"gi"),match=>match.replace(/\bhref\s*=\s*["'][^"']*["']/i,'href="'+url+'"').replace(/>[\s\S]*?<\/a\s*>$/i,'>'+footerTitle+'</a>')).replace(script,"");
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
const sitemap=join(root,"sitemap.xml");
if (existsSync(sitemap)) writeFileSync(sitemap,t.sitemap(readFileSync(sitemap,"utf8")));
const redirects = [];
for (const route of ["christmas.html","christmas","new-year.html","new-year"]) {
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
console.log("Website seasonal pages retired; Sky’s Light links enabled.");
