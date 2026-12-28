import { writeFileSync } from 'node:fs';
import { readContent, render, indexPath } from '../src/render.mjs';

writeFileSync(indexPath,render(readContent()),'utf8');
console.log('Página atualizada em docs/index.html');
