import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { normalize, renderPage } from '../docs/conteudo.mjs';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const contentPath = new URL('../docs/conteudo.json', import.meta.url);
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
  return renderPage(layout,data,config);
}
