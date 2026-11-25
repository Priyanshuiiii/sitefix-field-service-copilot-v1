import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import type { Sop, Site, Part } from './types.js';
let projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
while(!existsSync(path.join(projectRoot,'package.json'))){
  const parent=path.dirname(projectRoot);if(parent===projectRoot)throw new Error('Cannot locate project package.json');projectRoot=parent;
}
export const ROOT=projectRoot;
export const readJson=<T>(file:string):T=>JSON.parse(readFileSync(path.join(ROOT,file),'utf8'));
export const sops=readJson<Sop[]>('data/sops.json');
export const sites=readJson<Site[]>('data/sites.json');
export const inventorySeed=readJson<Part[]>('data/inventory.json');
