🌐 [English](README.md) | **Português (BR)**

# KANJI // KAIJU (`漢字怪獣`)

Um jogo arcade de digitação no navegador para treinar **kanji** (ou qualquer vocabulário/ideograma) enquanto defende sua linha contra os kanjis que caem do céu.

👉 **Jogue agora no navegador (sem cadastro):** https://kanji.sanderscheidegger.com

> **Feito de estudante para estudantes.**
> Este projeto **é e sempre será 100% gratuito, código aberto e sem anúncios**.

---

## Como o jogo funciona

- **Digite o significado** do kanji antes que ele alcance a linha de defesa — acertou, a nave dispara sozinha!
- **Acentos, maiúsculas e espaços são ignorados** na conferência (`água` = `agua`, `este ano` = `esteano`).
- **Lista 100% personalizável:** cole seus próprios kanjis no formato `Kanji = significado1, significado2`. Funciona com 1 ou vários caracteres (`今年 = este ano, ano atual`) — e até com outros sistemas de escrita (hiragana, katakana, coreano, grego, etc.).
- **Combos e Kanji Dourado:** acertos seguidos multiplicam a pontuação; kanjis dourados valem **×3 pontos** e devolvem **+1 vida**.
- **Velocidade sob medida:** ajuste a **Velocidade Inicial** (`0.4×` a `2.5×`) e a **Aceleração** (`0%` fixa até `+30%` por nível) direto no menu.
- **Superpoder (`TAB`):** você começa com **1 carga**, ganha **+1 carga a cada 10 peças eliminadas** (máximo de 2) e ao apertar `TAB` limpa todos os kanjis da tela!
- **Controles rápidos:**
  - `A–Z` — digitar a resposta
  - `ENTER` — apaga tudo o que foi digitado (ótimo para corrigir rápido)
  - `TAB` — ativa o superpoder
  - `⌫` / `DEL` — apaga uma letra / limpa tudo
  - `ESC` — pausa (e permite voltar à tela inicial)
  - **Celular / Tablet:** teclado integrado na tela (`⌨`)
- **Privacidade total:** sua lista de estudos, configurações e recordes ficam salvos apenas no seu próprio navegador (`localStorage`), sem conta e sem rastreamento.

---

## Como baixar e rodar offline no seu PC (Passo a Passo)

Mesmo que você nunca tenha mexido com programação, dá para rodar o jogo no seu computador em poucos minutos:

### Passo 1 — Instalar o Node.js (o `npm` já vem junto!)

O jogo usa **Node.js** (versão 22 ou superior) para montar os arquivos. O **`npm`** (gerenciador de pacotes) é instalado automaticamente junto com ele.

1. Acesse **https://nodejs.org/**
2. Clique para baixar a versão **LTS** (recomendada).
3. Execute o instalador clicando em **Avançar / Next** até concluir *(mantenha a opção **"Add to PATH"** marcada — ela já vem marcada por padrão)*.
4. **Feche e abra novamente** o terminal (no Windows: pesquise por **PowerShell** ou **Prompt de Comando** no Menu Iniciar; no Mac/Linux: abra o **Terminal**).
5. Digite os dois comandos abaixo (um por linha) para confirmar que deu certo:

```bash
node -v
npm -v
```

Se aparecerem números de versão (por exemplo `v22.x.x` e `10.x.x`), está tudo pronto!

> **Está em um PC Windows sem permissão de administrador?**
> Você pode baixar o **Standalone Binary (.zip)** em https://nodejs.org/en/download, extrair para uma pasta sua (ex.: `C:\Users\SEU_USUARIO\nodejs`) e adicionar essa pasta nas *Variáveis de Ambiente do Usuário* (`PATH`).
>
> **No Windows, o PowerShell bloqueou o comando `npm` com erro de política de execução?**
> Rode este comando uma única vez no PowerShell e tente novamente:
> ```powershell
> Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
> ```

---

### Passo 2 — Baixar o código do jogo

Escolha a opção que achar mais fácil:

#### Opção A — Baixar pelo botão ZIP (não precisa instalar Git)
1. Nesta página do GitHub, clique no botão verde **`<> Code`** → **`Download ZIP`**.
2. Extraia o arquivo `.zip` em uma pasta no seu computador (por exemplo, na sua pasta `Downloads` ou `Documentos`).
3. Abra a pasta extraída, clique na barra de endereço no topo da janela (no Windows), digite `powershell` e aperte **Enter** — o terminal já abre direto dentro da pasta certa!

#### Opção B — Clonar com Git (se você já usa Git)
```bash
git clone https://github.com/SanderScheidegger/kanji_game.git
cd kanji_game
```

---

### Passo 3 — Instalar as dependências (`node_modules`)

Com o terminal aberto **dentro da pasta do projeto**, rode:

```bash
npm install
```

Esse comando lê o arquivo `package.json` e baixa automaticamente as bibliotecas necessárias (React, Vite, Tailwind CSS) para dentro de uma pasta `node_modules`. Só precisa rodar uma vez!

---

### Passo 4 — Rodar o jogo!

Você tem duas formas de jogar offline:

#### 1. Modo desenvolvimento (ideal para testar ou modificar o código)
```bash
npm run dev
```
O terminal vai mostrar um link parecido com `http://localhost:5173`. Abra esse endereço no seu navegador e pronto — pode jogar! Para encerrar, aperte `Ctrl + C` no terminal.

#### 2. Gerar um arquivo único 100% offline (não precisa nem do terminal depois!)
```bash
npm run build
```
Esse comando cria a pasta `dist/` com **um único arquivo `dist/index.html`** contendo o jogo inteiro (código, estilo e sons sintetizados).
Você pode dar dois cliques nesse `index.html`, mandar para outro PC ou guardar num pen drive e jogar **completamente sem internet**!

---

## Idiomas e Traduções da Comunidade

O jogo suporta múltiplos idiomas via arquivos JSON simples em [`src/i18n/locales/`](src/i18n/locales/) (atualmente **Português (BR)** e **English**).

Quer traduzir o **Kanji Kaiju** para o seu idioma (Espanhol, Francês, Alemão, Japonês, etc.)?
Não precisa mexer em nenhum código TypeScript/React — basta copiar um arquivo `.json` e abrir um Pull Request!

📖 Veja o guia passo a passo em **[TRANSLATING.md](TRANSLATING.md)**.

---

## Licença

Distribuído sob a licença **MIT** — veja o arquivo [LICENSE](LICENSE) para detalhes.
Você pode estudar, modificar, criar versões para outros idiomas (como *Korean Kaiju*, *Greek Kaiju*, etc.) e redistribuir livremente, mantendo os créditos originais.
