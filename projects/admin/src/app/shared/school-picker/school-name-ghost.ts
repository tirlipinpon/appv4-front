/**
 * Suite grise affichée après le texte tapé dans le champ nom d'école.
 * La valeur du champ reste le texte saisi tant que Tab (ou équivalent) n'a pas accepté la suite.
 */

/** Enlève les accents et passe en minuscules, comme le back catalogue. */
export function foldSchoolText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * Meilleure suite à afficher en gris pour {@code typed}, d'après les écoles déjà renvoyées.
 * Préfère un préfixe du nom entier, sinon un préfixe d'un mot (insensible aux accents).
 */
export function bestSchoolNameGhost(typed: string, schools: readonly { name?: string }[]): string {
  if (!typed) {
    return '';
  }
  for (const school of schools) {
    const name = school.name ?? '';
    const ghost = schoolNameGhostSuffix(typed, name);
    if (ghost !== '') {
      return ghost;
    }
  }
  return '';
}

/**
 * Suite après {@code typed} : reste du mot en cours, ou le reste du nom si le mot est déjà complet.
 */
export function schoolNameGhostSuffix(typed: string, schoolName: string): string {
  if (!typed || !schoolName) {
    return '';
  }
  const { folded, endIndex } = foldWithEndIndexes(schoolName);
  const foldedQuery = foldSchoolText(typed);
  if (!foldedQuery) {
    return '';
  }

  const at = findMatchStart(folded, foldedQuery);
  if (at < 0) {
    return '';
  }
  const matchedEnd = endIndex[at + foldedQuery.length - 1] ?? schoolName.length;
  // Fin du mot qui contient la fin de la saisie (pas le 1er mot du nom) :
  // « ecole nouvelle » ne doit plus reproposer « nouvelle » en gris.
  const wordEnd = extendToWordEnd(schoolName, matchedEnd);
  if (matchedEnd < wordEnd) {
    return schoolName.slice(matchedEnd, wordEnd);
  }
  return schoolName.slice(matchedEnd);
}

function findMatchStart(foldedName: string, foldedQuery: string): number {
  if (foldedName.startsWith(foldedQuery)) {
    return 0;
  }
  for (let i = 1; i < foldedName.length; i++) {
    if (!isWordStart(foldedName, i)) {
      continue;
    }
    if (foldedName.startsWith(foldedQuery, i)) {
      return i;
    }
  }
  return -1;
}

function isWordStart(folded: string, index: number): boolean {
  const prev = folded[index - 1];
  return prev === undefined || !/[\p{L}\p{N}]/u.test(prev);
}

/** Avance jusqu'à la fin du mot si {@code index} est au milieu ; sinon le laisse tel quel. */
function extendToWordEnd(name: string, index: number): number {
  let i = index;
  while (i < name.length && /[\p{L}\p{N}'’]/u.test(name[i] ?? '')) {
    i += 1;
  }
  return i;
}

/** Pour chaque caractère plié, l'index de fin dans la chaîne d'origine. */
function foldWithEndIndexes(original: string): { folded: string; endIndex: number[] } {
  let folded = '';
  const endIndex: number[] = [];
  for (let i = 0; i < original.length; i++) {
    const piece = foldSchoolText(original[i] ?? '');
    for (let j = 0; j < piece.length; j++) {
      folded += piece[j];
      endIndex.push(i + 1);
    }
  }
  return { folded, endIndex };
}
