// Local verification only; uses Node directly, without shell interpolation.
import {spawnSync} from 'node:child_process';
import path from 'node:path';
const npmCli=process.env.npm_execpath;
if(!npmCli||!['npm-cli.js','npm.js'].includes(path.basename(npmCli)))throw Error('Run through npm run verify');
for(const args of [[npmCli,'test'],[npmCli,'run','eval'],['scripts/check_media_http.mjs'],['--test','--test-isolation=none','tests/ui_speech.test.mjs']]){
 const result=spawnSync(process.execPath,args,{stdio:'inherit'});
 if(result.error||result.status!==0)process.exit(result.status??1);
}
