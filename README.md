# ADPC — Portal Institucional Oficial (`adpc.social`)

Portal oficial da **Associação Desportiva Porto Colegiense (ADPC)** — Porto Real do Colégio, Alagoas.  
Fundada em 02/05/2004 · CNPJ `07.359.564/0001-64` · Utilidade Pública Municipal (Lei nº 30/2005) e Estadual (Lei nº 1740/2006).

## Estrutura de Produção
- `index.html` — Página principal semântica (SEO, Open Graph, JSON-LD, WCAG 2.1 AA)
- `css/styles.css` — Design system esportivo editorial responsivo
- `js/storage.js` — Banco de dados local persistente (IndexedDB) com validação de MIME/URL e backup JSON
- `js/app.js` — Interatividade, wizard de inscrição em 7 etapas, ficha oficial imprimível com escudo e painel administrativo
- `assets/` — Escudo otimizado (`WebP`/`JPEG`), favicon e documentos oficiais em `assets/docs/`
- `vercel.json` / `.htaccess` — Headers de segurança OWASP (CSP, HSTS, X-Frame-Options) e cache de longa duração
- `robots.txt`, `sitemap.xml`, `manifest.webmanifest` — SEO e suporte PWA

## Deploy
- **Vercel:** `vercel --prod`
- **Hostinger (`adpc.social`):** enviar os arquivos da raiz (`index.html`, `css/`, `js/`, `assets/`, `.htaccess`, `robots.txt`, `sitemap.xml`, `manifest.webmanifest`) para `public_html/`.
