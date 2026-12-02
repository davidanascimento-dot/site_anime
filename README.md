# MangaHub

Site de mangás com capítulos em português (MangaDex), favoritos e configurações.
Licença: MIT (veja LICENSE). O conteúdo dos mangás pertence aos seus autores.

## Como rodar
Precisa de Node.js 20+ (ou Bun).

```sh
npm install      # ou: bun install
npm run dev      # abre em http://localhost:8080
npm run build    # gera a versão final
```

## Onde editar
- `src/routes/` — páginas (index = início, manga.$id = ficha, read.$chapterId = leitor)
- `src/components/` — peças da interface (menu, cards, favoritos)
- `src/lib/manga.functions.ts` — busca de mangás e capítulos
- `src/styles.css` — cores e fontes
