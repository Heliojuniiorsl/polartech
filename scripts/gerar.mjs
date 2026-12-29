import { writeFileSync, copyFileSync } from 'node:fs';
import { readContent, render, indexPath } from '../src/render.mjs';

copyFileSync(new URL('../src/modelo.html',import.meta.url),new URL('../docs/admin/modelo.txt',import.meta.url));
writeFileSync(indexPath,render(readContent()),'utf8');
console.log('Página atualizada em docs/index.html');
