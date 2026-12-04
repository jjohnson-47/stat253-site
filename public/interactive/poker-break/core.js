// Pure five-card poker rules. Card IDs: suit * 13 + rank - 2.
export const SUITS = ['clubs', 'diamonds', 'hearts', 'spades'];
export const SYMBOLS = ['♣', '♦', '♥', '♠'];
export const NAMES = ['High card', 'One pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush', 'Royal flush'];
export const COUNTS = [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 36, 4];
export const TOTAL = 2598960;
export const rank = card => card % 13 + 2;
export const suit = card => Math.floor(card / 13);
export const face = card => ({11:'J',12:'Q',13:'K',14:'A'}[rank(card)] || String(rank(card)));
export const cardName = card => `${({11:'Jack',12:'Queen',13:'King',14:'Ace'}[rank(card)] || rank(card))} of ${SUITS[suit(card)]}`;
export function evaluate(cards) {
  if (cards.length !== 5 || new Set(cards).size !== 5 || cards.some(c => !Number.isInteger(c) || c < 0 || c > 51)) throw new Error('A hand must contain five distinct cards from a 52-card deck.');
  const ranks = cards.map(rank).sort((a,b) => b-a);
  const counts = new Map();
  for (const r of ranks) counts.set(r, (counts.get(r) || 0)+1);
  const groups = [...counts.entries()].sort((a,b) => b[1]-a[1] || b[0]-a[0]);
  const flush = cards.every(c => suit(c) === suit(cards[0]));
  const straight = counts.size === 5 ? (ranks[0]-ranks[4] === 4 ? ranks[0] : ranks.join(',') === '14,5,4,3,2' ? 5 : 0) : 0;
  let category, tie;
  if (flush && straight) { category = straight === 14 ? 9 : 8; tie = [straight]; }
  else if (groups[0][1] === 4) { category = 7; tie = groups.map(g => g[0]); }
  else if (groups[0][1] === 3 && groups[1][1] === 2) { category = 6; tie = groups.map(g => g[0]); }
  else if (flush) { category = 5; tie = ranks; }
  else if (straight) { category = 4; tie = [straight]; }
  else if (groups[0][1] === 3) { category = 3; tie = groups.map(g => g[0]); }
  else if (groups[0][1] === 2 && groups[1][1] === 2) { category = 2; tie = groups.map(g => g[0]); }
  else if (groups[0][1] === 2) { category = 1; tie = groups.map(g => g[0]); }
  else { category = 0; tie = ranks; }
  return {category, tie, name:NAMES[category]};
}
export function compare(a,b) {
  const left = Array.isArray(a) ? evaluate(a) : a;
  const right = Array.isArray(b) ? evaluate(b) : b;
  if (left.category !== right.category) return Math.sign(left.category-right.category);
  for (let i=0; i<left.tie.length; i++) if (left.tie[i] !== right.tie[i]) return Math.sign(left.tie[i]-right.tie[i]);
  return 0;
}
export function shuffledDeck(excluded = [], rng = Math.random) {
  const skip = new Set(excluded);
  const deck = Array.from({length:52}, (_,i) => i).filter(c => !skip.has(c));
  for (let i=deck.length-1; i>0; i--) {
    const j = Math.floor(rng()*(i+1));
    [deck[i],deck[j]] = [deck[j],deck[i]];
  }
  return deck;
}
// Explicit teaching heuristic, not an optimal strategy or a probability guarantee.
export function computerDiscards(cards) {
  const hand = evaluate(cards);
  if (hand.category >= 4) return [];
  const counts = new Map();
  cards.forEach(c => counts.set(rank(c), (counts.get(rank(c)) || 0)+1));
  if (hand.category >= 1) return cards.flatMap((c,i) => counts.get(rank(c)) === 1 ? [i] : []);
  const suits = [0,1,2,3].map(s => cards.filter(c => suit(c) === s).length);
  const four = suits.indexOf(4);
  if (four !== -1) return cards.flatMap((c,i) => suit(c) !== four ? [i] : []);
  const high = Math.max(...cards.map(rank));
  return cards.flatMap((c,i) => rank(c) !== high ? [i] : []);
}
export function replaceCards(cards, positions, deck) {
  if (new Set(positions).size !== positions.length || positions.some(p => !Number.isInteger(p) || p < 0 || p > 4) || deck.length < positions.length) throw new Error('Invalid draw.');
  const result = [...cards];
  for (const p of positions) result[p] = deck.pop();
  return result;
}
export const PRACTICE = {
  flush: {cards:[26,29,33,37,12], title:'Four hearts, one choice', prompt:'You have four hearts. Which card would you replace to chase a flush?', clue:'Keep the four hearts and replace the ace of clubs. Of the 47 cards you cannot see, 9 are hearts. Your chance of completing a flush in one card is 9/47, about 19.1%. Most attempts will miss; that does not make the choice wrong.'},
  pairs: {cards:[11,24,5,18,39], title:'Two pairs, one open spot', prompt:'Keep two pairs. What would turn this into a full house?', clue:'Keep the kings and sevens, and replace the two. Two kings and two sevens remain among 47 unseen cards. Either completes a full house: 4/47, about 8.5%.'},
  wheel: {cards:[12,13,27,41,3], title:'The ace has a second job', prompt:'Does ace, two, three, four, five already count as a straight?', clue:'Yes. An ace can be low in A–2–3–4–5 or high in 10–J–Q–K–A. This is a five-high straight, so a six-high straight beats it. Ace cannot wrap a sequence such as Q–K–A–2–3.'}
};
