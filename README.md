# Color Evolve

Jogo para aprender color grading no estilo DaVinci Resolve: rodas Lift/Gamma/Gain/Offset, contraste,
saturação, temperatura e tint, com scopes de verdade (histograma, waveform, parade, vectorscope).

- Cada questão nasce de um número único entregue pelo banco (`next_question`), então ninguém repete questão.
- A nota compara sua imagem com o alvo em Lab (ΔE), por zona e por scope.
- Fácil, Médio, Difícil e Fast edit, mais desafios rápidos de leitura de scope.

## Rodar

```bash
npm install
npm run dev
```

Testes: `npm test`. Build: `npm run build` (gera `dist/`).

## Banco

Supabase. O esquema está em `supabase/schema.sql`: as tabelas ficam fechadas e o site só chama funções
(`next_question`, `register_player`, `submit_result`, `leaderboard`, `fast_leaderboard`).
A chave em `src/config.ts` é a chave pública (publishable).

Fotos de exemplo: Unsplash, via Picsum.
