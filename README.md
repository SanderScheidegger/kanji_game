🌐 **English** | [Português (BR)](README.pt-BR.md)

# KANJI // KAIJU (`漢字怪獣`)

A neon arcade browser typing game to practice **kanji** (or any vocabulary / writing system) while defending your line against falling kanji.

👉 **Play now in your browser (no sign-up):** https://kanji.sanderscheidegger.com

> **Built by a student, for students.**
> This project **is and will always remain 100% free, open-source, and ad-free**.

---

## How it works

- **Type the meaning** of the falling kanji before it reaches your defense line — match it and the laser fires automatically!
- **Accents, capitalization, and spaces are ignored** when checking answers (`água` = `agua`, `this year` = `thisyear`).
- **Fully customizable study list:** paste your own list using `Kanji = meaning1, meaning2`. Works with single kanji or multi-character words (`今年 = this year, current year`) — and even other scripts (hiragana, katakana, Korean Hangul, Greek, Cyrillic, etc.).
- **Combos & Golden Kanji:** consecutive hits multiply your score; golden kanji grant **×3 points** and restore **+1 life**.
- **Custom speed settings:** adjust **Initial Speed** (`0.4×` to `2.5×`) and **Acceleration** (`0%` fixed up to `+30%` per level) right from the menu.
- **Superpower (`TAB`):** start with **1 charge**, earn **+1 charge every 10 hits** (max 2), and press `TAB` to clear every kanji on screen!
- **Controls:**
  - `A–Z` — type the answer
  - `ENTER` — clear everything typed (fast reset for typos)
  - `TAB` — activate superpower
  - `⌫` / `DEL` — backspace / clear all
  - `ESC` — pause (with option to return to main menu)
  - **Mobile / Tablet:** built-in on-screen keyboard (`⌨`)
- **Privacy-friendly:** your study list, settings, and high scores are saved locally in your browser (`localStorage`) — no account, no tracking.

---

## Run Offline on Your Computer (Easy Step-by-Step)

Even if you have never coded before, you can run Kanji Kaiju offline in a few minutes:

### Step 1 — Install Node.js (`npm` is included!)

The project uses **Node.js** (v22 or higher) to build the game. **`npm`** (the package manager) comes bundled automatically with Node.js.

1. Go to **https://nodejs.org/**
2. Download the **LTS** (recommended) version.
3. Run the installer and click **Next** until it finishes *(keep **"Add to PATH"** checked — it is enabled by default)*.
4. **Close and reopen** your terminal (Windows: open **PowerShell** or **Command Prompt** from the Start Menu; Mac/Linux: open **Terminal**).
5. Run these two commands (one per line) to confirm it worked:

```bash
node -v
npm -v
```

If both print version numbers (such as `v22.x.x` and `10.x.x`), you're ready!

> **On a Windows PC without administrator rights?**
> Download the **Standalone Binary (.zip)** from https://nodejs.org/en/download, extract it to a folder in your user directory (e.g. `C:\Users\YOUR_USER\nodejs`), and add that folder to your *User Environment Variables* (`PATH`).
>
> **On Windows, did PowerShell block `npm` with an execution policy error?**
> Run this once in PowerShell and try again:
> ```powershell
> Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
> ```

---

### Step 2 — Download the source code

Pick whichever option is easiest for you:

#### Option A — Download ZIP (no Git required)
1. On this GitHub page, click the green **`<> Code`** button → **`Download ZIP`**.
2. Extract the `.zip` file to a folder on your computer (e.g. `Downloads` or `Documents`).
3. Open the extracted folder. On Windows, click the folder's address bar at the top, type `powershell`, and press **Enter** — your terminal will open directly inside the project folder!

#### Option B — Clone with Git
```bash
git clone https://github.com/SanderScheidegger/kanji_game.git
cd kanji_game
```

---

### Step 3 — Install dependencies (`node_modules`)

With your terminal open **inside the project folder**, run:

```bash
npm install
```

This reads `package.json` and installs the required libraries (React, Vite, Tailwind CSS) into a local `node_modules` folder. You only need to run this once!

---

### Step 4 — Play offline!

You have two ways to run the game locally:

#### 1. Development mode (great for testing or tweaking the code)
```bash
npm run dev
```
The terminal will show a local link like `http://localhost:5173`. Open it in your browser and play! Press `Ctrl + C` in the terminal to stop it.

#### 2. Build a single 100% offline HTML file (no terminal needed afterwards!)
```bash
npm run build
```
This creates a `dist/` folder with **a single self-contained `dist/index.html`** file (code, styles, and synthesized audio all bundled inside).
You can double-click `dist/index.html`, copy it to a USB drive, and play **completely offline** anywhere!

---

## Languages & Community Translations

The game supports multiple languages via plain JSON files in [`src/i18n/locales/`](src/i18n/locales/) (currently **English** and **Português (BR)**).

Want to translate **Kanji Kaiju** into your language (Spanish, French, German, Japanese, etc.)?
No TypeScript or React code changes are needed — just copy a `.json` file and open a Pull Request!

📖 See the 3-step guide in **[TRANSLATING.md](TRANSLATING.md)**.

---

## License

Released under the **MIT License** — see [LICENSE](LICENSE) for details.
You are welcome to learn from, modify, remix for other languages (like *Korean Kaiju*, *Greek Kaiju*, etc.), and redistribute the code while keeping the original copyright notice.
