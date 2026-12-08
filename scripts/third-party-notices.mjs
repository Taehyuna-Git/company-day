import fs from 'node:fs/promises';
import path from 'node:path';
export async function writeBrowserNotices(bundle){
 const packages=new Set();
 for(const chunk of bundle.output)for(const id of Object.keys(chunk.modules||{})){
  const normalized=id.replaceAll('\\','/'),marker=normalized.lastIndexOf('/node_modules/');if(marker<0)continue;
  const relative=normalized.slice(marker+14).split('/');packages.add(relative[0].startsWith('@')?relative.slice(0,2).join('/'):relative[0]);
 }
 if(!packages.has('react')||!packages.has('lucide-react'))throw Error('Browser package inventory unavailable');
 let text='기업의 날 — Browser third-party notices\nGenerated from the modules included in app.js.\n\n';
 const inventory=[];
 for(const name of [...packages].sort()){
  const dir=path.join('node_modules',name),meta=JSON.parse(await fs.readFile(path.join(dir,'package.json'),'utf8'));
  let files=(await fs.readdir(dir)).filter(f=>/^(licen[sc]e|copying|notice)(\.|-|$)/i.test(f));
  // The core tarball omits the repository MIT license shipped with the matching theme.
  if(!files.length && name==='@astryxdesign/core' && meta.license==='MIT') files=['../theme-neutral/LICENSE'];
  if(!files.length && name==='@stylexjs/stylex' && meta.license==='MIT') files=[path.relative(dir,'scripts/licenses/stylex-MIT.txt')];
  if(!files.length)throw Error('License notice not found: '+name);
  text+='='.repeat(60)+'\n'+name+' '+meta.version+' | '+meta.license+'\n';
  for(const file of files){const target=path.join(dir,file);if((await fs.stat(target)).isFile())text+='\n'+await fs.readFile(target,'utf8')+'\n'}
  inventory.push({name,version:meta.version,license:meta.license});
 }
 text+='\nBklit UI — https://github.com/bklit/bklit-ui\n'+await fs.readFile('components/charts/BKLIT-LICENSE.txt','utf8');
 await fs.writeFile('public/third-party-notices.txt',text);
 await fs.mkdir('docs/audits',{recursive:true});
 await fs.writeFile('docs/audits/browser-packages.json',JSON.stringify(inventory,null,2)+'\n');
}
