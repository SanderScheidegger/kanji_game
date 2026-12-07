export interface Entry {
  kanji: string;
  meanings: string[];
  answers: string[];
}

/** Normalises an answer: lower-case, no accents, no spaces/punctuation. */
export function canonicalAnswer(value: string): string {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[\s\-_\u2013\u2014'\u2019"`.,!?;:()[\]{}]/g, "")
    .trim();
}

function displayMeaning(value: string): string {
  return String(value).replace(/\s+/g, " ").trim();
}

/** Parses "Kanji = meaning1, meaning2" lines (also accepts tab-separated rows). */
export function parseStudyList(rawList: string): Entry[] {
  const entries: Entry[] = [];
  const seen = new Set<string>();
  const lines = String(rawList).replace(/\r/g, "").split("\n");

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separator = trimmed.search(/[=\uFF1D\t]/);
    if (separator === -1) continue;

    const kanji = trimmed.slice(0, separator).replace(/\s+/g, "");
    const meanings = trimmed
      .slice(separator + 1)
      .split(/[,;|/\uFF0C\u3001]+/)
      .map(displayMeaning)
      .filter(Boolean);
    const answers = [...new Set(meanings.map(canonicalAnswer).filter(Boolean))];

    if (!kanji || !meanings.length || !answers.length) continue;

    const id = kanji + "|" + answers.join("|");
    if (seen.has(id)) continue;
    seen.add(id);
    entries.push({ kanji, meanings, answers });
  }

  return entries;
}

export const SAMPLE_DECK = `水 = água, agua
火 = fogo
山 = montanha, monte
日 = sol, dia
月 = lua, mês
木 = árvore, madeira
金 = ouro, dinheiro
土 = terra, solo
人 = pessoa
大 = grande
小 = pequeno
中 = meio, dentro
上 = cima, acima
下 = baixo, abaixo
口 = boca
目 = olho
手 = mão
足 = pé, perna
川 = rio
雨 = chuva
花 = flor
犬 = cachorro, cão
猫 = gato
学 = estudar, estudo`;
