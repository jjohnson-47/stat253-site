import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, compare, shuffledDeck, replaceCards, computerDiscards, COUNTS, TOTAL, PRACTICE} from '../public/interactive/poker-break/core.js';
const hand = (...cards) => cards.map(([r,s]) => s*13+r-2);
test('wheel is five-high; ace does not wrap; suits never break a tie', () => {
  const wheel = hand([14,0],[2,1],[3,2],[4,3],[5,0]);
  assert.deepEqual(evaluate(wheel).tie,[5]);
  assert.equal(compare(wheel,hand([2,0],[3,1],[4,2],[5,3],[6,0])),-1);
  assert.equal(evaluate(hand([12,0],[13,1],[14,2],[2,3],[3,0])).category,0);
  assert.equal(compare(wheel,hand([14,1],[2,2],[3,3],[4,0],[5,1])),0);
});
test('group rank precedes kickers and all remaining kickers matter', () => {
  assert.equal(compare(hand([2,0],[2,1],[14,2],[13,3],[12,0]), hand([3,0],[3,1],[6,2],[5,3],[4,0])),-1);
  assert.equal(compare(hand([5,0],[5,1],[5,2],[14,3],[14,0]),hand([6,0],[6,1],[6,2],[2,3],[2,0])),-1);
  assert.equal(compare(hand([5,0],[5,1],[5,2],[5,3],[14,0]),hand([6,0],[6,1],[6,2],[6,3],[2,0])),-1);
  assert.equal(compare(hand([12,0],[12,1],[3,2],[3,3],[14,0]),hand([12,2],[12,3],[4,0],[4,1],[2,0])),-1);
  assert.equal(compare(hand([10,0],[10,1],[14,2],[9,3],[8,0]),hand([10,2],[10,3],[14,0],[9,1],[7,0])),1);
  assert.equal(compare(hand([14,0],[12,0],[9,0],[8,0],[2,0]),hand([14,1],[12,1],[9,1],[7,1],[6,1])),1);
});
test('invalid hands fail; fresh deck and replacements preserve uniqueness', () => {
  assert.throws(() => evaluate([0,0,1,2,3]));
  assert.throws(() => evaluate([0,1,2,3,52]));
  assert.throws(() => evaluate([0,1,2]));
  const deck = shuffledDeck([],() => 0.42);
  assert.equal(new Set(deck).size,52);
  const player = deck.splice(0,5), other = deck.splice(0,5);
  const drawn = replaceCards(player,[0,2,4],deck);
  assert.equal(new Set([...drawn,...other,...deck]).size,49);
  assert.equal(drawn[1],player[1]);
  assert.throws(() => replaceCards(player,[0,0],deck));
});
test('practice scenarios and transparent computer choices match their explanations', () => {
  assert.equal(evaluate(PRACTICE.flush.cards).category,0);
  assert.deepEqual(computerDiscards(PRACTICE.flush.cards),[4]);
  assert.equal(evaluate(PRACTICE.pairs.cards).category,2);
  assert.deepEqual(computerDiscards(PRACTICE.pairs.cards),[4]);
  assert.equal(evaluate(PRACTICE.wheel.cards).category,4);
  assert.deepEqual(computerDiscards(PRACTICE.wheel.cards),[]);
  for (const [key, category, successes] of [['flush',5,9],['pairs',6,4]]) {
    const cards = PRACTICE[key].cards;
    let actual=0;
    for (const c of shuffledDeck(cards)) { const next=[...cards]; next[4]=c; if(evaluate(next).category===category) actual++; }
    assert.equal(actual,successes);
  }
});
test('exhaustive classification matches all 2,598,960 equally likely five-card hands', () => {
  const counts = Array(10).fill(0);
  for(let a=0;a<48;a++) for(let b=a+1;b<49;b++) for(let c=b+1;c<50;c++) for(let d=c+1;d<51;d++) for(let e=d+1;e<52;e++) counts[evaluate([a,b,c,d,e]).category]++;
  assert.deepEqual(counts,COUNTS);
  assert.equal(counts.reduce((a,b)=>a+b,0),TOTAL);
});
