import fs from 'node:fs'
if(process.env.CONTEXT!=='deploy-preview')throw Error('Only for isolated previews')
fs.mkdirSync('test-output',{recursive:true})
fs.mkdirSync('test-handlers',{recursive:true})
fs.writeFileSync('test-output/404.html','<meta name="robots" content="noindex">Private preview closed.')
for(const dir of ['js','css','assets','fonts','images','img','icons'])if(fs.existsSync(dir))fs.cpSync(dir,'test-output/'+dir,{recursive:true,filter:p=>!fs.lstatSync(p).isSymbolicLink()&&(fs.statSync(p).isDirectory()||/\.(js|mjs|css|jpe?g|png|svg|webp|woff2?|ttf|otf|mp3|mp4|webm|avif|ico|wav|ogg|m4a|gif|json)$/i.test(p))})
const pages={}
for(const n of ['index','index-de','index-es','index-pt','index-fr','skys-light'])pages[n]=fs.readFileSync(n+'.html','utf8')
fs.writeFileSync('test-handlers/preview.mjs','const pages='+JSON.stringify(pages)+';\n'+fs.readFileSync('test-gate.mjs','utf8'))
