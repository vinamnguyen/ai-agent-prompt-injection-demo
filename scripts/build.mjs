import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});
const ui=(await readFile('worker/ui.js','utf8')).replace('export const html=', 'const html=');
const server=(await readFile('worker/techzone.js','utf8')).replace("import { html } from './ui.js';",'');
await writeFile('dist/server/index.js',ui+'\n'+server);await copyFile('.openai/hosting.json','dist/.openai/hosting.json');console.log('Built TechZone Worker artifact.');
