import {SYMBOLS,NAMES,COUNTS,TOTAL,suit,face,cardName,evaluate,compare,shuffledDeck,computerDiscards,replaceCards,PRACTICE} from './core.js';
const $ = id => document.getElementById(id);
let game=null, rounds=0, wins=0, ties=0;
let counts=Array(10).fill(0), samples=0, running=false, stopRequested=false;
const descriptions=['No pair, straight or flush','One pair and three unmatched cards','Two different pairs','Three matching ranks','Consecutive ranks, mixed suits','Same suit, not consecutive','Three of one rank, two of another','Four matching ranks','Consecutive, same suit; excludes royal','10, J, Q, K, A, same suit'];
const pct = value => `${(value*100).toFixed(value < 0.001 ? 6 : 4)}%`;
function cardElement(card,index,selectable=false) {
  const el=document.createElement(selectable?'button':'div');
  el.className=`playing-card${suit(card)===1||suit(card)===2?' red':''}`;
  const selected=selectable && game.selected.has(index);
  el.setAttribute('aria-label',`${cardName(card)}${selectable ? (selected?', selected to replace':', keep') : ''}`);
  if(selectable) { el.type='button'; el.setAttribute('aria-pressed',String(selected)); el.addEventListener('click',() => toggle(index)); }
  else el.setAttribute('role','img');
  el.innerHTML=`<span class="face" aria-hidden="true">${face(card)}</span><span class="suit" aria-hidden="true">${SYMBOLS[suit(card)]}</span>${selectable?`<span class="card-action" aria-hidden="true">${selected?'REPLACE':'KEEP'}</span>`:''}`;
  return el;
}
function renderPlayer() {
  $('player-cards').replaceChildren(...game.player.map((c,i)=>cardElement(c,i,game.phase==='choose')));
  $('hand-name').textContent=evaluate(game.player).name;
}
function toggle(index) {
  if(!game||game.phase!=='choose') return;
  if(game.selected.has(index)) game.selected.delete(index); else game.selected.add(index);
  const el=$('player-cards').children[index], replacement=cardElement(game.player[index],index,true);
  el.replaceWith(replacement); replacement.focus();
  updateSelection();
}
function updateSelection() {
  const n=game.selected.size;
  $('selection').textContent=`Keeping ${5-n}; replacing ${n}.`;
  $('draw').textContent=n?`Replace ${n} ${n===1?'card':'cards'}`:'Keep all five';
}
function deal() {
  const scenario=$('scenario').value;
  const preset=PRACTICE[scenario];
  const deck=shuffledDeck(preset?.cards||[]);
  const player=preset?[...preset.cards]:deck.splice(0,5);
  const computer=deck.splice(0,5);
  game={player,computer,deck,initial:evaluate(player),selected:new Set(),phase:'choose',scenario};
  $('phase').textContent='Choose cards to replace';
  $('scenario-prompt').textContent=preset?`${preset.title}. ${preset.prompt}`:'A fresh 52-card deck is shuffled for every round. Both players get five cards from that same deck.';
  $('prediction').disabled=false; $('prediction').value=''; $('draw').disabled=false; $('hint').disabled=false;
  $('hint-text').hidden=true; $('hint').setAttribute('aria-expanded','false'); $('opponent').hidden=true;
  $('round-result').textContent=`${preset?'Practice':'Random'} hand dealt: ${game.initial.name}. Select replacements, make a prediction, then draw once.`;
  $('deal').textContent='Deal a new hand'; renderPlayer(); updateSelection();
}
function hint() {
  const preset=PRACTICE[game.scenario];
  $('hint-text').textContent=preset?preset.clue:'Look for repeated ranks or four cards of one suit. Keeping a made hand can be sensible. A change within the same category can still make a hand stronger: a pair of kings beats a pair of twos. Before you decide, say which cards would help you.';
  $('hint-text').hidden=!$('hint-text').hidden;
  $('hint').setAttribute('aria-expanded',String(!$('hint-text').hidden));
}
function draw() {
  if(!game||game.phase!=='choose') return;
  const prediction=$('prediction').value;
  if(!prediction) { $('round-result').textContent='Make a prediction first. There is no penalty for being surprised.'; $('prediction').focus(); return; }
  const discarded=[...game.selected].sort((a,b)=>a-b);
  const computerBefore=evaluate(game.computer);
  const computerPositions=computerDiscards(game.computer);
  game.player=replaceCards(game.player,discarded,game.deck);
  game.computer=replaceCards(game.computer,computerPositions,game.deck);
  game.phase='done';
  const final=evaluate(game.player), other=evaluate(game.computer);
  const direction=final.category>game.initial.category?'up':final.category<game.initial.category?'down':'same';
  const match=direction===prediction;
  const outcome=compare(final,other);
  rounds++; if(outcome>0) wins++; if(outcome===0) ties++;
  renderPlayer();
  $('selection').textContent=discarded.length?`You replaced ${discarded.length} ${discarded.length===1?'card':'cards'}. This round is complete.`:'You kept all five cards. This round is complete.';
  $('phase').textContent='Draw complete'; $('prediction').disabled=true; $('draw').disabled=true; $('hint').disabled=true;
  const result=document.createElement('p');
  const headline=document.createElement('strong');
  headline.textContent=outcome>0?'Your hand takes this round.':outcome<0?'The computer takes this round.':'The round is a tie.';
  result.append(headline,` You finished with ${final.name.toLowerCase()}; the computer has ${other.name.toLowerCase()}.`);
  const feedback=document.createElement('p');
  feedback.textContent=`${match?'Your prediction matched.':'A useful surprise.'} Your category ${direction==='same'?'stayed the same':`moved ${direction}`}: ${game.initial.name} → ${final.name}. ${discarded.length===0?'Keeping all five guarantees an unchanged hand.': 'One result tells you what happened, not how likely it was. Try the same choice again to see the variation.'}`;
  const tiebreak=document.createElement('p');
  tiebreak.textContent=final.category===other.category?'Same category: compare the matching group first, then the remaining cards in descending order. For straights, compare the top of the sequence; A–2–3–4–5 is five-high. Suits never break a tie.':'The hand reference below lists the categories from strongest to weakest.';
  $('round-result').replaceChildren(result,feedback,tiebreak);
  $('computer-cards').replaceChildren(...game.computer.map((c,i)=>cardElement(c,i)));
  $('computer-explanation').textContent=`The computer started with ${computerBefore.name.toLowerCase()}, replaced ${computerPositions.length} ${computerPositions.length===1?'card':'cards'}, and finished with ${other.name.toLowerCase()}.`;
  $('opponent').hidden=false;
  $('round-tally').textContent=`Completed rounds: ${rounds}. Yours: ${wins}; computer: ${rounds-wins-ties}; ties: ${ties}. Includes selected practice hands. This tally is not a probability estimate.`;
  $('round-result').focus();
}
function renderStats() {
  const watched=Number($('watch').value);
  $('sample-size').textContent=samples.toLocaleString('en-US');
  $('watched-label').textContent=`${NAMES[watched]} observed`;
  $('observed').textContent=samples?pct(counts[watched]/samples):'No sample yet';
  $('exact').textContent=pct(COUNTS[watched]/TOTAL);
  $('frequency-body').replaceChildren(...NAMES.map((name,index)=>({name,index})).reverse().map(({name,index})=>{
    const tr=document.createElement('tr');
    if(index===watched) tr.className='watched';
    const label=document.createElement('th'); label.scope='row'; label.textContent=name; tr.append(label);
    for(const text of [descriptions[index],pct(COUNTS[index]/TOTAL),samples?pct(counts[index]/samples):'—',counts[index].toLocaleString('en-US')]) { const td=document.createElement('td'); td.textContent=text; tr.append(td); }
    return tr;
  }));
}
function setRunning(value) {
  running=value; $('simulate').disabled=value; $('simulate-large').disabled=value; $('reset').disabled=value; $('stop').disabled=!value;
}
function simulate(number) {
  if(running) return;
  setRunning(true); stopRequested=false; let done=0;
  const chunk=()=>{
    if(!stopRequested) {
      const end=Math.min(done+100,number);
      for(;done<end;done++) { const deck=shuffledDeck(); counts[evaluate(deck.slice(0,5)).category]++; samples++; }
      renderStats();
    }
    if(done<number&&!stopRequested) { setTimeout(chunk,0); return; }
    setRunning(false); renderStats();
    const w=Number($('watch').value), expected=samples*COUNTS[w]/TOTAL;
    $('simulation-status').textContent=`${stopRequested?'Stopped after':'Added'} ${done.toLocaleString('en-US')} fresh deals. ${NAMES[w]}: ${counts[w]} observed in ${samples.toLocaleString('en-US')} trials; about ${expected.toFixed(2)} expected on average. Random variation is normal, including zero counts for rare hands.`;
  };
  $('simulation-status').textContent=`Dealing ${number.toLocaleString('en-US')} fresh hands. You can stop and keep the completed trials.`;
  setTimeout(chunk,0);
}
$('deal').addEventListener('click',deal);
$('draw').addEventListener('click',draw);
$('hint').addEventListener('click',hint);
$('watch').addEventListener('change',renderStats);
$('simulate').addEventListener('click',()=>simulate(1000));
$('simulate-large').addEventListener('click',()=>simulate(10000));
$('stop').addEventListener('click',()=>{stopRequested=true;});
$('reset').addEventListener('click',()=>{if(running)return; counts=Array(10).fill(0);samples=0;renderStats();$('simulation-status').textContent='Experiment reset. No trials yet. Each new trial uses a fresh deck.';});
renderStats();
