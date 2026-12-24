// Roster, punch table and tuning numbers. Every fighter here is invented.
export const FIGHTERS = [
  { id: 'vale', name: 'Marcus Vale', nick: 'The Metronome', from: 'Leeds, England', record: '21-2 (9 KO)', stance: 'o', style: 'outboxer',
    stats: { pow: 70, spd: 88, sta: 86, chin: 74, def: 84 }, look: { skin: '#9a6a4b', hair: '#17110e', trunks: '#f2ead6', trim: '#16130f', gloves: '#c8281e', boots: '#f2ead6', style: 'curls', buzz: true, height: 1.88, bulk: .96 } },
  { id: 'kessel', name: 'Dario Kessel', nick: 'Brickyard', from: 'Rotterdam, Netherlands', record: '18-4 (15 KO)', stance: 'o', style: 'slugger',
    stats: { pow: 91, spd: 68, sta: 74, chin: 86, def: 64 }, look: { skin: '#d9a98a', hair: '#3a2416', trunks: '#16130f', trim: '#e9b320', gloves: '#16130f', boots: '#16130f', style: 'mohawk', buzz: true, beard: true, height: 1.83, bulk: 1.08 } },
  { id: 'ibarra', name: 'Tomás Ibarra', nick: 'El Relámpago', from: 'Hermosillo, Mexico', record: '24-3 (14 KO)', stance: 's', style: 'swarmer',
    stats: { pow: 76, spd: 90, sta: 92, chin: 78, def: 70 }, look: { skin: '#c08a62', hair: '#120d0b', trunks: '#1f7a4a', trim: '#f2ead6', gloves: '#1f7a4a', boots: '#f2ead6', style: 'curls', buzz: true, height: 1.75, bulk: 1.0 } },
  { id: 'asante', name: 'Kofi Asante', nick: 'Night Train', from: 'Kumasi, Ghana', record: '19-1 (16 KO)', stance: 'o', style: 'slugger',
    stats: { pow: 88, spd: 78, sta: 80, chin: 82, def: 72 }, look: { skin: '#5b3a29', hair: '#0c0908', trunks: '#c8281e', trim: '#e9b320', gloves: '#e9b320', boots: '#c8281e', style: 'none', buzz: true, beard: true, height: 1.85, bulk: 1.05 } },
  { id: 'takeda', name: 'Jun Takeda', nick: 'Quiet Storm', from: 'Osaka, Japan', record: '22-1 (8 KO)', stance: 'o', style: 'counter',
    stats: { pow: 72, spd: 86, sta: 84, chin: 76, def: 92 }, look: { skin: '#d8aa86', hair: '#0f0d0c', trunks: '#1d5d8f', trim: '#f2ead6', gloves: '#1d5d8f', boots: '#16130f', style: 'curls', buzz: true, height: 1.78, bulk: .97 } },
  { id: 'monroe', name: 'Ezekiel Monroe', nick: 'Sweet Science', from: 'Philadelphia, USA', record: '26-2 (12 KO)', stance: 's', style: 'outboxer',
    stats: { pow: 78, spd: 92, sta: 82, chin: 72, def: 88 }, look: { skin: '#6e4631', hair: '#0c0908', trunks: '#5b2a86', trim: '#e9b320', gloves: '#f2ead6', boots: '#5b2a86', style: 'afro', buzz: true, height: 1.83, bulk: .98 } },
  { id: 'drahos', name: 'Viktor Drahos', nick: 'The Anvil', from: 'Ostrava, Czechia', record: '27-3 (23 KO)', stance: 'o', style: 'slugger',
    stats: { pow: 95, spd: 70, sta: 78, chin: 92, def: 70 }, look: { skin: '#e2b79b', hair: '#b79a62', trunks: '#5f6670', trim: '#c8281e', gloves: '#c8281e', boots: '#16130f', style: 'none', buzz: true, height: 1.90, bulk: 1.1 } },
  { id: 'quintero', name: 'Rafael Quintero', nick: 'Matador', from: 'Seville, Spain', record: '31-0 (19 KO)', stance: 'o', style: 'counter', champ: true,
    stats: { pow: 86, spd: 90, sta: 90, chin: 88, def: 93 }, look: { skin: '#b98360', hair: '#15100d', trunks: '#e9b320', trim: '#16130f', gloves: '#16130f', boots: '#e9b320', style: 'curls', buzz: true, beard: true, height: 1.80, bulk: 1.02 } },
];
export const STAT_NAMES = { pow: 'Power', spd: 'Speed', sta: 'Stamina', chin: 'Chin', def: 'Defence' };
export const rating = s => Math.round((s.pow + s.spd + s.sta + s.chin + s.def) / 5);

// wind/hit/total are seconds at speed 1; reach is root-to-root distance in metres for a 1.83 m fighter.
export const PUNCHES = {
  jab:    { name: 'Jab',            hand: 'lead', wind: .08, hit: .21, total: .50, dmg: 4.2, cost: 2.8, reach: 1.24, kind: 'straight' },
  cross:  { name: 'Cross',          hand: 'rear', wind: .13, hit: .32, total: .70, dmg: 9.0, cost: 6.0, reach: 1.22, kind: 'straight', power: true },
  hookL:  { name: 'Lead hook',      hand: 'lead', wind: .15, hit: .36, total: .76, dmg: 9.4, cost: 6.8, reach: .98,  kind: 'hook', power: true },
  hookR:  { name: 'Rear hook',      hand: 'rear', wind: .17, hit: .40, total: .82, dmg: 11.0, cost: 7.6, reach: .98, kind: 'hook', power: true },
  upperL: { name: 'Lead uppercut',  hand: 'lead', wind: .16, hit: .38, total: .80, dmg: 9.2, cost: 7.0, reach: .90,  kind: 'upper', power: true },
  upperR: { name: 'Rear uppercut',  hand: 'rear', wind: .17, hit: .41, total: .84, dmg: 11.4, cost: 7.8, reach: .90, kind: 'upper', power: true },
};
// Timing windows, in seconds. These are what make defence a matter of reading the punch, not mashing.
export const TIMING = { parry: .26, parryRest: .6, dodgeFrom: .04, dodgeTo: .32, dodgeRest: .25, chain: .38, comboFree: 3 };
export const DIFFICULTY = {
  amateur:  { name: 'Amateur',  react: .32, defend: .3, parry: .04, busy: .55, dmg: .8,  taken: 1.15 },
  pro:      { name: 'Pro',      react: .22, defend: .55, parry: .12, busy: .8,  dmg: 1.0, taken: 1.0 },
  champion: { name: 'Champion', react: .15, defend: .74, parry: .26, busy: 1.0, dmg: 1.12, taken: .92 },
};
// Combos the computer picks from, by style. A trailing 'b' sends the punch to the body.
export const COMBOS = {
  outboxer: [['jab'], ['jab', 'jab'], ['jab', 'cross'], ['jab', 'jab!'], ['jab', 'cross', 'hookL'], ['jab!', 'cross'], ['cross']],
  swarmer:  [['jab', 'cross', 'hookL'], ['hookL!', 'hookL'], ['jab', 'upperR', 'hookL'], ['hookL!', 'hookR!', 'hookL'], ['cross!', 'hookL'], ['jab', 'cross']],
  slugger:  [['jab', 'cross'], ['cross'], ['hookL', 'cross'], ['jab', 'hookR'], ['upperR', 'hookL'], ['hookR!', 'hookL'], ['cross', 'hookL', 'cross']],
  counter:  [['jab'], ['cross'], ['jab', 'cross'], ['hookL'], ['cross', 'hookL'], ['jab!', 'cross'], ['upperL', 'cross']],
};
export const RANGE = { outboxer: 1.2, swarmer: .86, slugger: 1.0, counter: 1.14 };
