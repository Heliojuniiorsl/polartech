import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { normalize, catalog, esc, fields } from '../docs/conteudo.mjs';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const contentPath = new URL('../conteudo.json', import.meta.url);
export const indexPath = new URL('../docs/index.html', import.meta.url);
const layout = readFileSync(new URL('./modelo.html', import.meta.url),'utf8');

export { normalize };

export function publicConfig(config=JSON.parse(readFileSync(new URL('../config.publica.json',import.meta.url),'utf8'))) {
  const { SUPABASE_URL:url, SUPABASE_PUBLISHABLE_KEY:key }=config;
  if (!url && !key) return null;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(key)) {
    throw new Error('Confira a URL e a chave publicável em config.publica.json.');
  }
  return {url,key};
}

export function readContent() {
  return normalize(JSON.parse(readFileSync(contentPath,'utf8')));
}

export function render(data, config=publicConfig()) {
  const x=normalize(data);
  const values=fields(x);
  values.remoto=config ? '\n  <meta name="polartech" content="'+esc(config.url)+'" data-key="'+esc(config.key)+'">' : '';
  values.cards=catalog(x).map((item,index)=>{
    const [image,alt,width=764,height=508]=item.photo;
    return `<li>
          <button class="service" type="button" data-choice="${item.id}" data-text="${esc(item.texto)}" data-hint="${esc(item.dica)}" aria-haspopup="dialog" aria-label="${esc(item.titulo)}">
            <span class="photo"><img src="assets/${image}.webp" width="${width}" height="${height}" alt="${alt}"${index>3?' fetchpriority="low"':''}></span>
            <span class="caption">${esc(item.titulo)}<svg aria-hidden="true"><use href="#plus"/></svg></span>
          </button>
        </li>`;
  }).join('\n        ');
  return layout.replace(/{{(\w+)}}/g,(_,key)=>{
    if(!Object.hasOwn(values,key)) throw new Error('Campo ausente no modelo: '+key);
    return values[key];
  });
}
