/**
 * Plagiarism check. Code is reduced to a stream of token *kinds* (identifiers -> "v", numbers -> "n"...)
 * so renaming variables or changing spacing/comments does not hide copying.
 */
const KEYWORDS = new Set(
  `if else for while do return int long float double char bool void auto const static struct class public private
  protected new delete include define using namespace std def import from as in not and or is None True False print
  input range len elif try except finally with lambda yield break continue switch case default let var function
  console log cin cout endl printf scanf string vector map set pair true false null this main String System out println
  Scanner nextInt`.split(/\s+/),
);

function codeTokens(code: string): string[] {
  const stripped = code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/.*$/gm, ' ')
    .replace(/#(?!include|define).*$/gm, ' ')
    .replace(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g, ' S ');
  const raw = stripped.match(/[A-Za-z_]\w*|\d+(?:\.\d+)?|==|!=|<=|>=|&&|\|\||\+\+|--|<<|>>|[^\s\w]/g) ?? [];
  return raw.map((t) => (/^\d/.test(t) ? 'n' : /^[A-Za-z_]/.test(t) ? (KEYWORDS.has(t) || t === 'S' ? t : 'v') : t));
}

function textTokens(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

function shingles(tokens: string[], k: number): Set<string> {
  const set = new Set<string>();
  if (tokens.length < k) {
    if (tokens.length) set.add(tokens.join(' '));
    return set;
  }
  for (let i = 0; i + k <= tokens.length; i++) set.add(tokens.slice(i, i + k).join(' '));
  return set;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  const [small, big] = a.size < b.size ? [a, b] : [b, a];
  for (const x of small) if (big.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

export interface SimilarityInput {
  attemptId: string;
  value: string;
}

export function findSimilarPairs(kind: 'CODE' | 'WRITTEN', items: SimilarityInput[], threshold = 0.55) {
  const prepared = items
    .map((it) => {
      const tokens = kind === 'CODE' ? codeTokens(it.value) : textTokens(it.value);
      return { ...it, size: tokens.length, set: shingles(tokens, kind === 'CODE' ? 5 : 3) };
    })
    .filter((p) => p.size >= (kind === 'CODE' ? 15 : 12)); // too short to judge
  const pairs: { a: string; b: string; similarity: number }[] = [];
  for (let i = 0; i < prepared.length; i++) {
    for (let j = i + 1; j < prepared.length; j++) {
      const s = jaccard(prepared[i].set, prepared[j].set);
      if (s >= threshold) pairs.push({ a: prepared[i].attemptId, b: prepared[j].attemptId, similarity: Math.round(s * 100) });
    }
  }
  return pairs.sort((x, y) => y.similarity - x.similarity);
}
