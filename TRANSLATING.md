# Translating KANJI // TYPE

All game text lives as plain JSON files inside [`src/i18n/locales/`](src/i18n/locales/).
New languages are **auto-discovered** — no TypeScript or React code changes are needed!

---

## How to add a new language (3 steps)

1. **Copy the English template:**
   Duplicate `src/i18n/locales/en.json` and rename it using your language's ISO code (for example: `es.json`, `fr.json`, `de.json`, `ja.json`, `it.json`).

2. **Update `_meta` and translate the values:**
   ```json
   {
     "_meta": {
       "code": "es",
       "name": "Español",
       "short": "ES"
     },
     ...
   }
   ```
   - Translate only the **values** (on the right side of `:`), never the keys (on the left side).
   - Keep placeholders like `{count}`, `{level}`, `{combo}`, `{pct}`, `{charges}`, `{max}`, `{lives}`, `{rank}` intact.
   - Translate the `sampleDeck` list at the bottom so new players get sample kanji meanings in their own language!

3. **Open a Pull Request on GitHub:**
   Commit your new `src/i18n/locales/<lang>.json` file and submit a Pull Request. The language selector in the menu will pick it up automatically.

> **Fallback safety:** If a translation is missing any key added in a future update, the game automatically falls back to English so nothing ever breaks.

---

## Como editar ou adicionar um idioma (Português)

1. Para **editar** o inglês ou português, basta abrir `src/i18n/locales/en.json` ou `src/i18n/locales/pt-BR.json` em qualquer editor de texto e alterar os textos à direita dos dois pontos (`:`).
2. Para **adicionar um idioma novo** (por exemplo espanhol), copie `en.json` para `src/i18n/locales/es.json`, atualize o bloco `_meta` (`code`, `name`, `short`), traduza os textos mantendo os marcadores entre chaves (`{level}`, `{count}`, etc.) e envie um Pull Request.
3. Não precisa mexer em nenhum arquivo `.ts` ou `.tsx` — o jogo detecta novos `.json` automaticamente!

