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
function transforms(archived) {
  const names = Object.keys(archived).map(name=>name.replace(/\./g,"\\.")).join("|");
  const path = `(?:https:\\/\\/skysbridge\\.org\\/|\\/)?(?:${names})(?:[?#][^"']*)?`;
  const anchor = `<a\\b[^>]*\\bhref\\s*=\\s*(["'])${path}\\1[^>]*>[\\s\\S]*?<\\/a\\s*>`;
  const script = /<script\b[^>]*\bsrc\s*=\s*["'][^"']*\/?christmas-special\.js(?:\?[^"']*)?["'][^>]*>\s*<\/script\s*>/gi;
  return {
    html(s) { return s.replace(new RegExp(`<p\\b[^>]*>\\s*${anchor}\\s*<\\/p\\s*>`,"gi"),"").replace(new RegExp(anchor,"gi"),"").replace(script,""); },
    sitemap(s) { return s.replace(/<url>[\s\S]*?<\/url>\s*/g,part=>new RegExp(`<loc>https:\\/\\/skysbridge\\.org\\/(?:${names})<\\/loc>`,"i").test(part)?"":part); }
  };
}
const t = transforms(archived);
for (const file of readdirSync(root).filter(name=>name.endsWith(".html"))) {
  const full=join(root,file);
  if (Object.hasOwn(archived,file)) { unlinkSync(full); continue; }
  const before=readFileSync(full,"utf8"), after=t.html(before);
  if (before!==after) writeFileSync(full,after);
}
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
console.log("Website Christmas links, script and six seasonal routes retired; memorial data and native source untouched.");
