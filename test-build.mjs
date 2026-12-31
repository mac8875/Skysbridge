import fs from 'node:fs'
if(process.env.CONTEXT!=='deploy-preview')throw Error('Only for isolated previews')
fs.mkdirSync('test-output',{recursive:true})
fs.mkdirSync('test-handlers',{recursive:true})
fs.writeFileSync('test-output/404.html','<meta name="robots" content="noindex">Private preview closed.')
