/**
 * Fiction-specific tells: cliches that saturate model-written prose, and the
 * character and place names models reach for again and again.
 */
import type { Candidate } from '../types';
import { AI_KIND, PRIORITY } from '../types';
import { APOS, matches } from '../text';
import { runFlags } from './shared';
import type { Flag } from './shared';

const SHOW = 'Show the physical reaction in your own terms.';

const FLAGS: Flag[] = [
  { re: /\b(?:sent|sending|send)\s+(?:a\s+)?(?:shivers?|chills?)\s+down\s+(?:his|her|my|their|your|the)\s+spine\b/gi, message: `Common AI fiction cliche. ${SHOW}` },
  { re: /\b(?:a\s+)?(?:shiver|chill)\s+(?:ran|crept|went|raced)\s+down\s+(?:his|her|my|their|your)\s+spine\b/gi, message: `Common AI fiction cliche. ${SHOW}` },
  {
    re: new RegExp(`\\blet\\s+out\\s+a\\s+breath\\s+(?:he|she|i|they|you)\\s+(?:didn${APOS}t|did\\s+not)\\s+know\\s+(?:he|she|i|they|you)\\s+(?:was|were|had\\s+been)\\s+holding\\b`, 'gi'),
    message: 'One of the most repeated lines in AI fiction. Replace it with something specific to this character.'
  },
  { re: /\bthe\s+air\s+(?:was\s+|grew\s+|felt\s+|hung\s+)?(?:thick|heavy|electric|charged)\s+with\b/gi, message: '"The air was thick with ..." is a frequent AI phrase. Name the concrete detail instead.' },
  { re: /\bhung\s+(?:heavy\s+|thick\s+)?in\s+the\s+air\b/gi, message: '"Hung in the air" is a frequent AI phrase. Show how the characters react.' },
  { re: new RegExp(`\\b(?:couldn${APOS}t|could\\s+not)\\s+help\\s+but\\b`, 'gi'), message: '"Couldn\'t help but" is overused by AI. Use the verb directly: "couldn\'t help but smile" -> "smiled".' },
  { re: /\bvoice\s+(?:was\s+|is\s+)?(?:barely|scarcely|little\s+more)\s+(?:above|than)\s+a\s+whisper\b/gi, message: 'Very common AI phrasing. Try "whispered", or describe the voice another way.' },
  { re: /\beyes\s+(?:sparkling|glinting|twinkling|gleaming|glimmering|dancing)\s+with\s+(?:mischief|amusement|determination|curiosity|excitement)\b/gi, message: 'Stock AI character description. Pick a concrete, unexpected detail.' },
  { re: /\ba\s+(?:wave|surge|rush|pang)\s+of\s+\w+\s+(?:washed|swept|crashed|flooded|coursed)\s+(?:over|through)\b/gi, message: '"A wave of X washed over" is a frequent AI phrase. Show the emotion through action.' },
  { re: /\b(?:his|her|my|their)\s+heart\s+(?:pounded|hammered|raced|thundered)\s+(?:in|against)\s+(?:his|her|my|their)\s+(?:chest|ribcage|ribs)\b/gi, message: 'Stock AI fiction line. Find a less familiar physical cue.' },
  { re: /\ba\s+(?:mix|mixture|blend|cocktail)\s+of\s+\w+\s+and\s+\w+\b/gi, message: '"A mixture of X and Y" is common AI emotional shorthand. Show one feeling, then the other.' },
  { re: /\bsomething\s+(?:shifted|changed)\s+(?:in|between|inside)\b/gi, message: '"Something shifted" is vague and very common in AI fiction. Say what changed.' },
  { re: /\bthe\s+weight\s+of\s+(?:his|her|their|my|the|those|these)\s+(?:words|decision|choices?|world|silence|truth|gaze|responsibility)\b/gi, message: '"The weight of X" is a frequent AI phrase. Show its effect instead.' },
  { re: /\bmaybe,\s+just\s+maybe\b/gi, message: '"Maybe, just maybe" is an AI favourite.' },
  { re: /\blittle\s+did\s+(?:he|she|they|i|we|you)\s+know\b/gi, message: 'Stock foreshadowing that AI uses constantly. Build the tension in the scene.' },
  { re: /\bunspoken\s+(?:understanding|promise|tension|agreement|bond)\b/gi, message: 'Frequent AI phrase. Show the understanding through what they do.' },
  { re: /\b(?:a\s+)?dance\s+of\s+(?:light|shadows?|power|emotions?|words)\b/gi, message: '"A dance of ..." is a common AI metaphor. Use a fresher image.' },
  { re: /\b(?:smell(?:ed|s)?|scent|tang|taste)\s+of\s+ozone\b/gi, message: 'The smell of ozone is a famous AI fiction tic.' },
  { re: /\bpetrichor\b/gi, message: '"Petrichor" is a word AI fiction leans on heavily. "The smell of rain" is more natural.' },
  { re: /\b(?:her|his|my|their)\s+breath\s+hitched\b/gi, message: '"Breath hitched" is an AI fiction staple.' },
  { re: /\bthe\s+ghost\s+of\s+a\s+smile\b/gi, message: '"The ghost of a smile" is an AI fiction staple.' },
  { re: /\ba\s+smile\s+tugg(?:ed|ing)\s+at\s+(?:the\s+)?corners?\s+of\b/gi, message: '"A smile tugged at the corner of her mouth" is an AI fiction staple.' },
  { re: /\bthe\s+silence\s+stretched\b/gi, message: '"The silence stretched" is an AI fiction staple.' },
  { re: /\b(?:almost|barely|nearly)\s+imperceptible\b/gi, message: '"Almost imperceptible" is an AI fiction staple.' },
  { re: /\ba\s+beat\s+(?:passed|of\s+silence)\b/gi, message: '"A beat passed" is an AI fiction staple.' },
  { re: /\bsteel(?:ed|ing)\s+(?:herself|himself|myself|themselves)\b/gi, message: '"Steeled herself" is an AI fiction staple.' },
  { re: /\b(?:the\s+)?world\s+(?:seemed\s+to\s+)?(?:hold|held)\s+its\s+breath\b/gi, message: '"The world held its breath" is an AI fiction staple.' },
  { re: /\btime\s+seemed\s+to\s+(?:slow|stop|stand\s+still)\b/gi, message: '"Time seemed to slow" is an AI fiction staple.' },
  { re: /\ba\s+comfortable\s+silence\b/gi, message: '"A comfortable silence" is an AI fiction staple.' }
];

// Names models reuse so often that readers (and classifiers) recognize them.
const AI_NAMES =
  /\b(?:Elara|Kael|Kaelen|Kaelith|Lyra|Seraphina|Zephyr|Elowen|Thorne|Lirael|Lysandra|Aethelgard|Eldoria|Veridia|Oakhaven|Willowbrook|Silverwood|Sarah\s+Chen|Marcus\s+Chen|Elena\s+Rodriguez|Elena\s+Vasquez|Evelyn\s+Reed|Aris\s+Thorne|Elias\s+Thorne|Silas\s+Thorne|Elara\s+Voss)\b/g;

export function fictionRule(text: string, out: Candidate[]): void {
  runFlags(text, FLAGS, 'fiction', out);

  const seen = new Set<string>();
  for (const m of matches(text, AI_NAMES)) {
    const key = m[0].replace(/\s+/g, ' ');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      rule: 'name',
      kind: AI_KIND,
      message: 'AI models reuse this name constantly, so readers and detectors recognize it. Consider a less common name.',
      suggestions: [],
      priority: PRIORITY.flag
    });
  }
}
