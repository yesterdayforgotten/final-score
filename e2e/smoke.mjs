// End-to-end smoke test against the built app (npm run build && npx vite preview).
// Uses the system Chromium: CHROMIUM=/usr/bin/chromium node e2e/smoke.mjs [baseUrl] [shotDir]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4173/';
const shots = process.argv[3] ?? 'e2e/shots';
mkdirSync(shots, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: process.env.SCHEME ?? 'light' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

// Centre the target first so the floating dock never covers it.
const tap = async (loc) => {
  await loc.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  try {
    await loc.click({ timeout: 5000 });
  } catch (e) {
    await page.screenshot({ path: `${shots}/FAIL.png` });
    console.log(await page.evaluate(() => { const c = document.querySelector('.content'); const s = document.querySelector('.screen').getBoundingClientRect(); const d = document.querySelector('.dock').getBoundingClientRect(); return JSON.stringify({ st: c.scrollTop, ch: c.clientHeight, sh: c.scrollHeight, wy: scrollY, dsh: document.documentElement.scrollHeight, ih: innerHeight, screenTop: s.top, screenH: s.height, dockTop: d.top, dockH: d.height, bodyST: document.body.scrollTop }); }));
    throw e;
  }
};
const shot = (name) => page.screenshot({ path: `${shots}/${name}.png` });
const expect = async (cond, msg) => { if (!(await cond)) throw new Error('FAILED: ' + msg); console.log('ok -', msg); };
const text = () => page.locator('body').innerText();

await page.goto(base);
await page.waitForSelector('text=Final Score');
await shot('01-home-empty');
await page.getByRole('button', { name: 'Settings' }).click();
await page.getByRole('switch', { name: 'Vibration' }).click();
await expect((await page.evaluate(() => localStorage.getItem('fs.haptics'))) === 'off', 'vibration can be turned off in settings');
await expect((await page.getByRole('switch', { name: 'Vibration' }).getAttribute('aria-checked')) === 'false', 'vibration switch shows off');
await page.waitForTimeout(300);
await shot('01a-settings');
await page.getByRole('switch', { name: 'Vibration' }).click();
await page.locator('.bsheet').getByRole('button', { name: 'Done' }).click();
await page.waitForTimeout(300);

// ---------- Skull King ----------
await page.getByRole('button', { name: /Skull King/ }).click();
await page.getByRole('button', { name: 'New game' }).click();
for (const n of ['Maya', 'Theo', 'Jules', 'Priya']) {
  await page.getByPlaceholder(/Player name|Add another player/).fill(n);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`.seats >> text=${n}`);
}
await shot('02-sk-new');
await page.getByRole('button', { name: /Start game/ }).click();
await page.waitForSelector('text=Bids total');

async function skRound(bids, tricks, bonus, allMade = false) {
  for (const [name, b] of Object.entries(bids)) await tap(page.getByRole('radiogroup', { name: `${name}'s bid` }).getByRole('radio', { name: String(b), exact: true }));
  await page.getByRole('button', { name: 'Enter tricks' }).click();
  if (allMade) await tap(page.getByRole('button', { name: 'Everyone made their bid' }));
  for (const [name, t] of Object.entries(tricks)) await tap(page.getByRole('radiogroup', { name: `${name}'s tricks` }).getByRole('radio', { name: String(t), exact: true }));
  if (bonus) await bonus();
}

// Round 1 (1 card): Maya bid 1 took 1 (+20), Theo 0/0 (+10), Jules 1/0 (−10), Priya 0/0 (+10)
// Theo and Priya's bids are left blank: blank counts as 0.
await skRound({ Maya: 1, Jules: 1 }, { Maya: 1 });
await expect((await page.locator('.pc', { hasText: 'Theo' }).locator('.sub').innerText()).startsWith('Bid 0'), 'skull king: a blank bid counts as 0');
for (const n of ['Theo', 'Jules', 'Priya'])
  await expect((await page.getByRole('radiogroup', { name: `${n}'s tricks` }).getByRole('radio', { name: '0', exact: true }).getAttribute('aria-checked')) === 'true', `${n}'s tricks fill in as 0 once the total is met`);
await page.getByRole('button', { name: /Next round/ }).click();
// Round 2 (2 cards): Jules bid 1 took 1 + Skull King taken by mermaid (+40) = 60
await page.waitForSelector('text=Round 2 of 10');
await expect((await page.locator('.pc .nm .t').allInnerTexts()).join(',') === 'Maya,Theo,Jules,Priya', 'skull king cards stay in seat order between rounds');
await expect((await page.locator('.pc', { has: page.locator('.dealer') }).locator('.nm .t').innerText()) === 'Theo', 'dealer badge moves to the next seat');
// "Everyone made their bid" fills in tricks = bids; then Priya's is corrected to 0.
await skRound({ Maya: 1, Theo: 0, Jules: 1, Priya: 1 }, { Priya: 0 }, async () => {
  await tap(page.locator('.pc', { hasText: 'Jules' }).getByRole('button', { name: /Bonuses/ }));
  await tap(page.getByRole('switch', { name: 'Skull King taken' }));
}, true);
await shot('03-sk-tricks-bonus');
const totals = await page.locator('.tp .s').allInnerTexts();
await expect(JSON.stringify(totals) === JSON.stringify(['40', '30', '50', '0']), `SK totals after 2 rounds ${totals}`);
await page.getByRole('button', { name: /Next round/ }).click();
await page.waitForSelector('text=Round 3 of 10');
await page.getByRole('radiogroup', { name: "Maya's bid" }).getByRole('radio', { name: '2', exact: true }).click();
await shot('04-sk-bids-r3');
// Light/dark switch from inside a game
await page.getByRole('button', { name: 'More', exact: true }).click();
await page.getByRole('radio', { name: 'Dark' }).click();
await expect((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'switch to dark mode mid-game');
await shot('04a-sk-dark-toggle');
await page.getByRole('radio', { name: 'Auto' }).click();
await expect((await page.evaluate(() => document.documentElement.dataset.theme)) === (process.env.SCHEME === 'dark' ? 'dark' : 'light'), 'auto follows the phone again');
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// Scoreboard, edit round 1, back
await page.getByRole('button', { name: 'Scoreboard' }).click();
await page.waitForSelector('table');
await shot('05-sk-board');
await page.locator('tbody tr').first().click();
await page.waitForSelector('text=Editing');
await tap(page.getByRole('radiogroup', { name: "Jules's tricks" }).getByRole('radio', { name: '1', exact: true }));
await tap(page.getByRole('radiogroup', { name: "Maya's tricks" }).getByRole('radio', { name: '0', exact: true }));
await page.getByRole('button', { name: 'Done' }).click();
await page.waitForSelector('text=Round 3 of 10');
// Rename mid-game by tapping a score tile
await page.getByRole('button', { name: /^Priya, .*Tap to rename/ }).click();
await page.getByLabel('New name').fill('Priyanka');
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForSelector('.pc >> text=Priyanka');
await expect(true, 'rename a player mid-game');
await page.getByRole('button', { name: /^Priyanka, .*Tap to rename/ }).click();
await page.getByLabel('New name').fill('Priya');
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForSelector('.pc >> text=Priya');
await page.waitForTimeout(300);
const t2 = await page.locator('.tp .s').allInnerTexts();
await expect(JSON.stringify(t2) === JSON.stringify(['10', '30', '80', '0']), `SK totals after editing round 1 ${t2}`);

// Shorten the game mid-way: last round 4 cards
await page.getByRole('button', { name: 'More', exact: true }).click();
await page.getByRole('button', { name: 'Change number of rounds' }).click();
for (let i = 0; i < 7; i++) await page.locator('.bsheet').getByRole('button', { name: 'Fewer cards in the last round' }).click();
await expect(await page.locator('.bsheet').getByRole('button', { name: 'Fewer cards in the last round' }).isDisabled(), 'skull king last round cannot go below the current round');
await page.locator('.bsheet').getByRole('button', { name: 'Done' }).click();
await page.waitForSelector('text=Round 3 of 3');
await expect(true, 'skull king last round changed mid-game');

// End early -> result -> rematch
await page.getByRole('button', { name: 'Scoreboard' }).click();
await page.getByRole('button', { name: 'More', exact: true }).click();
await page.getByRole('button', { name: 'End game now' }).click();
await page.getByRole('button', { name: 'End game', exact: true }).click();
await page.waitForSelector('text=Final scores');
await page.waitForSelector('text=Jules wins');
await shot('06-sk-result');
await page.getByRole('button', { name: 'Rematch' }).click();
await page.waitForSelector('.seats >> text=Priya');
await expect((await page.locator('.seats .lrow').count()) === 4, 'rematch keeps 4 players');
// Rematch keeps the shortened game (last round 3); stretch it to 3–9.
for (let i = 0; i < 6; i++) await tap(page.getByRole('button', { name: 'More cards in the last round' }));
await tap(page.getByRole('button', { name: 'More cards in the first round' }));
await tap(page.getByRole('button', { name: 'More cards in the first round' }));
await expect((await text()).includes('9 cards each · 7 rounds in all'), 'skull king first/last card counts');
await shot('07a-sk-options');
await page.getByRole('button', { name: 'Cancel' }).click();
await page.waitForSelector('text=Past games');
await shot('07-sk-gamehome');

// ---------- Flip 7 ----------
await page.goto(base + '#/');
await page.getByRole('button', { name: /Flip 7/ }).click();
await page.getByRole('button', { name: 'New game' }).click();
// suggestion from Skull King players
await page.getByPlaceholder('Player name').fill('ma');
await page.waitForSelector('.sugg >> text=Maya');
await shot('08-f7-suggest');
await page.locator('.sugg').getByRole('button', { name: /Maya/ }).click();
await page.locator('.quick').getByRole('button', { name: /Theo/ }).click();
await page.getByPlaceholder('Add another player').fill('Sam');
await page.keyboard.press('Enter');
await page.waitForSelector('.seats >> text=Sam');
await page.getByRole('button', { name: /Start game/ }).click();
await page.waitForSelector('text=This round');

async function f7Round(scores) {
  for (const [name, v] of Object.entries(scores)) {
    if (v === 'bust') await tap(page.getByRole('button', { name: `${name} went bust` }));
    else await page.getByLabel(`${name}'s score`).fill(String(v));
  }
}
await f7Round({ Maya: 34, Theo: 'bust' });
await expect((await page.locator('.pc', { hasText: 'Maya' }).locator('.sub').innerText()) === '166 to win', 'flip 7 shows points to win');
// Sam uses the card picker: 0,1,3,5,6,8,9 = 32 + Flip 7 15 = 47
await tap(page.getByRole('button', { name: "Count Sam's cards" }));
for (const n of [0, 1, 3, 5, 6, 8, 9]) await page.locator('.deck').getByRole('button', { name: String(n), exact: true }).click();
await shot('09-f7-picker');
await page.getByRole('button', { name: 'Use 47' }).click();
await page.waitForSelector('text=Flip 7 +15');
await shot('10-f7-round');
await page.getByRole('button', { name: /Next round/ }).click();
for (let i = 0; i < 3; i++) {
  await page.waitForSelector(`text=Round ${i + 2} ·`);
  await f7Round({ Maya: 60, Theo: 20, Sam: 10 });
  const btn = page.getByRole('button', { name: /Next round|Finish game/ });
  await btn.click();
}
await page.waitForSelector('text=Final scores');
await page.waitForSelector('text=Maya wins');
await shot('11-f7-result');
const ft = await page.locator('.total').allInnerTexts();
await expect(JSON.stringify(ft) === JSON.stringify(['214', '77', '60']), `F7 final ${ft}`);


// ---------- Bank ----------
await page.goto(base + '#/');
await page.getByRole('button', { name: /^Bank/ }).click();
await page.getByRole('button', { name: 'New game' }).click();
await page.locator('.quick').getByRole('button', { name: /Maya/ }).click();
await page.locator('.quick').getByRole('button', { name: /Theo/ }).click();
await page.getByRole('button', { name: /Start game/ }).click();
await page.waitForSelector('text=Tap a player to bank');
await expect((await page.getByRole('radio', { name: 'My dice' }).getAttribute('aria-checked')) === 'true', 'bank defaults to your own dice');
await expect((await page.locator('.turn b').innerText()) === "Maya's roll", 'bank shows whose roll it is');
const key = (k) => page.locator('.keys, .keys2').getByRole('button', { name: k, exact: true });
await key('7 · +70').click();
await expect((await page.locator('.turn b').innerText()) === "Theo's roll", 'turn passes to the next player');
await key('5').click();
await key('6').click();
await expect((await page.locator('.amt').innerText()) === '81', 'bank: 7 is +70 in the safe rolls');
await page.locator('.pl', { hasText: 'Maya' }).click();
await expect(await page.locator('.keys').getByRole('button', { name: /12 is always doubles/ }).isDisabled(), '12 is disabled after the safe rolls (always doubles)');
await key('4').click();
await key('Doubles ×2').click();
await page.waitForSelector('.flash.dbl');
await expect((await page.locator('.flash .fb').innerText()) === '×2', 'big flash confirms the roll');
await page.waitForTimeout(150);
await shot('13b-bank-flash');
await expect((await page.locator('.amt').innerText()) === '170', 'bank: doubles double after three rolls');
await shot('13-bank-keypad');
await page.locator('.pl', { hasText: 'Theo' }).click();
await page.waitForSelector('text=Everyone banked');
const bt = await page.locator('.tp .s').allInnerTexts();
await expect(JSON.stringify(bt) === JSON.stringify(['81', '170']), `bank totals ${bt}`);
await expect((await page.locator('.pl', { hasText: 'Maya' }).locator('.gap').innerText()).includes('89 behind'), 'bank shows the gap to the leader');
await page.locator('.pl', { hasText: 'Theo' }).click();
await page.getByRole('button', { name: 'Undo bank' }).click();
await page.waitForSelector('text=Tap a player to bank');
await expect((await page.locator('.tp .s').allInnerTexts())[1] === '0', 'a bank can be undone later in the round');
await shot('13c-bank-gold-banner');
await page.locator('.pl', { hasText: 'Theo' }).click();
await page.waitForSelector('text=Everyone banked');
await page.getByRole('button', { name: /Next round/ }).click();
await page.waitForSelector('text=Round 2 of 10');
await page.getByRole('button', { name: 'More', exact: true }).click();
await page.getByRole('button', { name: 'Change number of rounds' }).click();
await page.locator('.bsheet').getByRole('button', { name: '15', exact: true }).click();
await shot('13a-bank-rounds');
await page.locator('.bsheet').getByRole('button', { name: 'Done' }).click();
await page.waitForSelector('text=Round 2 of 15');
await expect(true, 'bank rounds changed mid-game');
await page.getByRole('radio', { name: 'On-screen dice' }).click();
await page.getByRole('button', { name: /Roll the dice/ }).click();
await page.waitForTimeout(900);
await expect((await page.locator('.hist .rc').count()) === 1, 'on-screen dice records a roll');
await shot('14-bank-dice');


// ---------- Herd Mentality ----------
await page.goto(base + '#/');
await page.getByRole('button', { name: /Herd Mentality/ }).click();
await page.getByRole('button', { name: 'New game' }).click();
for (const n of ['Maya', 'Theo', 'Jules']) await page.locator('.quick').getByRole('button', { name: new RegExp(n) }).click();
await tap(page.getByRole('button', { name: 'Move Theo up' }));
await expect((await page.locator('.seats .nm').allInnerTexts()).join(',') === 'Theo,Maya,Jules', 'arrows reorder players on the new-game screen');
await tap(page.getByRole('button', { name: 'Move Theo down' }));
for (let i = 0; i < 5; i++) await tap(page.getByRole('button', { name: 'Fewer cows to win' }));
await page.getByRole('button', { name: /Start game/ }).click();
await page.waitForSelector('.qcard .q');
const q1 = await page.locator('.qcard .q').innerText();
await expect(q1.length > 5, `herd shows a question: "${q1}"`);
await page.getByRole('button', { name: 'Different question' }).click();
await expect((await page.locator('.qcard .q').innerText()) !== q1, 'herd can skip to a different question');
const pc = (n) => page.locator('.pc', { hasText: n });
await tap(pc('Maya').getByRole('button', { name: 'In the herd' }));
await tap(pc('Theo').getByRole('button', { name: 'In the herd' }));
await tap(pc('Jules').getByRole('button', { name: 'Odd one out' }));
await shot('15-herd-round');
await page.getByRole('button', { name: /Next round/ }).click();
await page.waitForSelector('text=Jules has the pink cow');
await expect(true, 'pink cow goes to the odd one out');
await page.getByRole('button', { name: 'More', exact: true }).click();
await page.getByRole('button', { name: 'Change seat order' }).click();
await page.locator('.bsheet').getByRole('button', { name: 'Move Jules up' }).click();
await page.locator('.bsheet').getByRole('button', { name: 'Done' }).click();
await page.waitForTimeout(300);
const seatOrder = await page.locator('.pc .nm .t').allInnerTexts();
await expect(seatOrder.join(',') === 'Maya,Jules,Theo', `seat order can change mid-game (${seatOrder.join(',')})`);
await tap(pc('Maya').getByRole('button', { name: 'In the herd' }));
await page.getByRole('button', { name: /Next round/ }).click();
await page.waitForSelector('text=Round 3');
await tap(pc('Maya').getByRole('button', { name: 'In the herd' }));
await page.getByRole('button', { name: 'Finish game' }).click();
await page.waitForSelector('text=Maya wins');
await expect(true, 'first to the target without the pink cow wins');
await shot('16-herd-result');

// ---------- manage players ----------
await page.goto(base + '#/');
await page.getByRole('button', { name: 'Settings' }).click();
await page.getByRole('button', { name: 'Manage players' }).click();
await page.waitForSelector('text=Players here are suggested');
await shot('17-players');
await page.getByRole('button', { name: 'Forget Sam' }).click();
await page.locator('.bsheet').getByRole('button', { name: 'Forget' }).click();
await page.waitForTimeout(300);
await expect(!(await text()).includes('Sam'), 'forgotten player leaves the list');
await page.getByRole('button', { name: 'Back' }).click();
await page.getByRole('button', { name: /Flip 7/ }).click();
await page.getByRole('button', { name: 'New game' }).click();
await page.waitForSelector('.quick');
await expect(!(await page.locator('.quick').innerText()).includes('Sam'), 'forgotten player is no longer suggested');

// ---------- Any game (Hearts: lowest wins, ends at 50) ----------
await page.goto(base + '#/');
await page.getByRole('button', { name: /Any game/ }).click();
await page.getByRole('button', { name: 'New game' }).click();
await page.locator('.quick').getByRole('button', { name: /Maya/ }).click();
await page.locator('.quick').getByRole('button', { name: /Theo/ }).click();
await page.getByLabel('What are you playing?').fill('Hearts');
await tap(page.getByRole('radio', { name: 'Lowest score' }));
await tap(page.getByRole('radio', { name: 'At a score' }));
await page.getByLabel('Target score').fill('50');
await shot('19-any-new');
await page.getByRole('button', { name: /Start game/ }).click();
await page.waitForSelector('.gt >> text=Hearts');
await page.getByLabel("Maya's score", { exact: true }).fill('30');
await page.getByLabel("Maya's score", { exact: true }).press('Enter');
await expect(await page.getByLabel("Theo's score", { exact: true }).evaluate((el) => el === document.activeElement), "keyboard Next moves to the next player's score");
await tap(page.getByRole('button', { name: "Make Theo's score negative or positive" }));
await page.getByLabel("Theo's score", { exact: true }).fill('5');
await expect((await page.getByLabel("Theo's score", { exact: true }).inputValue()) === '−5', 'any game takes negative scores with ±');
await shot('20-any-round');
await page.getByRole('button', { name: /Next round/ }).click();
await page.getByLabel("Maya's score", { exact: true }).fill('25');
await page.getByLabel("Theo's score", { exact: true }).fill('10');
await page.getByRole('button', { name: 'Finish game' }).click();
await page.waitForSelector('text=Theo wins');
await expect(true, 'any game: lowest total wins when someone reaches the target');
await page.goto(base + '#/g/any/new');
await page.locator('.names').getByRole('button', { name: 'Hearts' }).click();
await expect((await page.getByLabel('What are you playing?').inputValue()) === 'Hearts', 'any game suggests names used before');
await expect((await page.getByRole('radio', { name: 'Lowest score' }).getAttribute('aria-checked')) === 'true', 'picking a past name brings back its settings');
await page.waitForSelector('text=New Hearts game');
await shot('19a-any-name');

// ---------- Azul ----------
await page.goto(base + '#/g/azul/new');
await page.locator('.quick').getByRole('button', { name: /Maya/ }).click();
await page.locator('.quick').getByRole('button', { name: /Theo/ }).click();
await page.getByRole('button', { name: /Start game/ }).click();
await page.waitForSelector('text=Tap the tiles each player placed');
const azMaya = page.locator('.pc', { has: page.getByRole('button', { name: "Maya's board" }) });
const azTheo = page.locator('.pc', { has: page.getByRole('button', { name: "Theo's board" }) });
await tap(azMaya.getByRole('button', { name: 'Row 1, blue', exact: true }));
await expect((await azTheo.getByRole('radio', { name: 'Type a number' }).count()) === 0, "azul: only one player's board is open at a time");
await tap(page.getByRole('button', { name: 'Next: Theo' }));
await tap(azTheo.getByRole('radio', { name: 'Type a number' }));
await azTheo.getByLabel("Theo's points").fill('5');
await page.getByRole('button', { name: /Next round/ }).click();
await page.waitForSelector('text=Round 2');
await tap(azMaya.getByRole('button', { name: 'Row 1, yellow', exact: true }));
await expect((await azMaya.locator('.delta').innerText()) === '+2', 'azul counts linked tiles');
await tap(azMaya.getByRole('radiogroup', { name: "Maya's floor tiles" }).getByRole('radio', { name: '2', exact: true }));
await expect((await azMaya.locator('.delta').innerText()) === '0', 'azul floor penalty (2 tiles = −2)');
await tap(page.getByRole('button', { name: "Theo's board" }));
await page.waitForTimeout(350);
await shot('22-azul-round');
await azTheo.getByLabel("Theo's points").fill('3');
await tap(azTheo.getByRole('switch', { name: 'Theo finished a row' }));
await tap(azTheo.getByRole('button', { name: 'More full rows' }));
await page.getByRole('button', { name: 'Finish game' }).click();
await page.waitForSelector('text=Theo wins');
await expect((await page.locator('.total').allInnerTexts()).join(',') === '10,1', 'azul totals with typed scores and bonuses');

// ---------- Beat the Heat ----------
await page.goto(base + '#/g/beat-the-heat/new');
await page.locator('.quick').getByRole('button', { name: /Maya/ }).click();
await page.locator('.quick').getByRole('button', { name: /Theo/ }).click();
await tap(page.getByRole('button', { name: 'Lower ending score' }));
await tap(page.getByRole('button', { name: 'Lower ending score' }));
await tap(page.getByRole('button', { name: 'Lower ending score' }));
await tap(page.getByRole('button', { name: 'Lower ending score' }));
await page.getByRole('button', { name: /Start game/ }).click();
await page.waitForSelector('text=ends at 22');
await page.getByLabel("Maya's points").fill('10');
await tap(page.getByRole('button', { name: "Count Theo's cards" }));
await page.locator('.bsheet').getByRole('button', { name: 'More cards worth 1' }).click();
await page.locator('.bsheet').getByRole('button', { name: 'More cards worth 1' }).click();
await page.locator('.bsheet').getByRole('button', { name: 'More cards worth 7' }).click();
await shot('23-heat-counter');
await page.locator('.bsheet').getByRole('button', { name: 'Use 9' }).click();
await page.getByRole('button', { name: /Next round/ }).click();
await page.getByLabel("Maya's points").fill('13');
// Theo left blank: counts as 0
await page.getByRole('button', { name: 'Finish game' }).click();
await page.waitForSelector('text=Theo wins');
await expect(true, 'beat the heat: lowest wins once someone reaches the end score');

// ---------- Qwixx ----------
await page.goto(base + '#/g/qwixx/new');
await page.locator('.quick').getByRole('button', { name: /Maya/ }).click();
await page.locator('.quick').getByRole('button', { name: /Theo/ }).click();
await page.getByRole('button', { name: /Start game/ }).click();
await page.waitForSelector('.qrow');
await tap(page.getByRole('button', { name: 'red 2', exact: true }));
await tap(page.getByRole('button', { name: 'red 4', exact: true }));
await expect(await page.getByRole('button', { name: 'red 3', exact: true }).isDisabled(), 'qwixx: no crossing to the left of a cross');
await expect(await page.getByRole('button', { name: 'red 12', exact: true }).isDisabled(), 'qwixx: last number needs five crosses');
await tap(page.getByRole('button', { name: 'blue 12', exact: true }));
await tap(page.getByRole('button', { name: 'Penalty 1' }));
await expect((await page.locator('.sheet', { hasText: 'Maya' }).locator('.tot').innerText()) === '-1', 'qwixx scores rows and penalties (3 + 1 − 5)');
await tap(page.getByRole('button', { name: 'Roll dice on screen' }));
await tap(page.getByRole('button', { name: 'Roll the dice' }));
await page.waitForTimeout(800);
await shot('27-qwixx-sheet');
await page.getByRole('button', { name: /End turn · Maya takes a penalty/ }).waitFor();
await expect(true, 'qwixx: the app tracks whose roll it is; crossing nothing costs a penalty');
const mayaChip = page.locator('.pk:not(.more)', { hasText: 'Maya' }).locator('.chip:not([disabled])').first();
await tap(mayaChip);
await page.getByRole('button', { name: "End Maya's turn" }).waitFor();
await expect((await page.locator('.pk:not(.more)', { hasText: 'Theo' }).locator('.chip:not([disabled])').count()) >= 1, 'qwixx: everyone may cross the white sum');
await tap(mayaChip);
await tap(page.getByRole('button', { name: /End turn · Maya takes a penalty/ }));
await page.waitForSelector('text=Turn 2 · round 1');
await expect((await page.locator('.roller').innerText()).includes('Theo'), 'qwixx: the dice pass to the next player');
await expect((await page.locator('.sheet', { hasText: 'Maya' }).locator('.tot').innerText()) === '-6', 'qwixx: the penalty is added');
await tap(page.locator('.sheet', { hasText: 'Theo' }).locator('.ph'));
await tap(page.getByRole('radio', { name: 'Enter counts' }));
for (let i = 0; i < 6; i++) await tap(page.getByRole('button', { name: 'More red crosses' }));
for (let i = 0; i < 6; i++) await tap(page.getByRole('button', { name: 'More green crosses' }));
await tap(page.getByRole('switch', { name: 'Theo locked red' }));
await tap(page.getByRole('switch', { name: 'Theo locked green' }));
await page.waitForSelector('text=two rows locked');
await expect(true, 'qwixx: two locked rows end the game');
await page.getByRole('button', { name: 'Finish game' }).click();
await page.waitForSelector('text=Theo wins');
await expect((await page.locator('.total').allInnerTexts()).join(',') === '56,-6', 'qwixx final totals (each locked row of 6 + lock = 28)');

// ---------- Pig ----------
await page.goto(base + '#/');
await page.getByRole('button', { name: /^Pig/ }).click();
await page.getByRole('button', { name: 'New game' }).click();
await page.locator('.quick').getByRole('button', { name: /Maya/ }).click();
await page.locator('.quick').getByRole('button', { name: /Theo/ }).click();
await page.getByRole('button', { name: /Start game/ }).click();
await page.waitForSelector("text=Maya's turn");
await expect(await page.getByRole('button', { name: /Roll to start/ }).isDisabled(), "pig: can't hold before rolling");
await tap(page.getByRole('button', { name: 'Rolled 6' }));
await tap(page.getByRole('button', { name: 'Rolled 5' }));
await expect((await page.locator('.tt .num').innerText()) === '11', 'pig: rolls add up the turn total');
await shot('31-pig-turn');
await tap(page.getByRole('button', { name: 'Hold · bank 11' }));
await page.waitForSelector("text=Theo's turn");
await tap(page.getByRole('button', { name: 'Rolled 4' }));
await tap(page.getByRole('button', { name: 'Rolled a 1' }));
await page.waitForSelector('text=Everyone has had a turn');
await expect((await page.locator('.pl', { hasText: 'Theo' }).locator('.st').innerText()) === 'Rolled a 1', 'pig: a 1 ends the turn with nothing');
await tap(page.getByRole('button', { name: 'Undo the last turn' }));
await page.waitForSelector("text=Theo's turn");
await expect((await page.locator('.tt .num').innerText()) === '4', 'pig: undo reopens the last turn');
await tap(page.getByRole('button', { name: 'Rolled a 1' }));
await page.getByRole('button', { name: /Next round/ }).click();
await page.waitForSelector("text=Maya's turn");
await tap(page.getByRole('radio', { name: 'On-screen die' }));
await tap(page.getByRole('button', { name: /^Roll the die/ }));
await page.waitForTimeout(900);
await tap(page.getByRole('radio', { name: 'My die' }));
await tap(page.getByRole('button', { name: 'Undo', exact: true }));
await page.waitForSelector("text=Maya's turn");
for (let i = 0; i < 15; i++) await page.getByRole('button', { name: 'Rolled 6' }).click();
await page.waitForSelector('text=that wins');
await tap(page.getByRole('button', { name: /Hold · bank 90/ }));
await page.waitForSelector('text=Maya reaches 100');
await page.getByRole('button', { name: 'Finish game' }).click();
await page.waitForSelector('text=Maya wins');
await expect((await page.locator('.total').allInnerTexts()).join(',') === '101,0', 'pig: first to 100 wins straight away');

await page.goto(base + '#/g/pig/new');
await page.locator('.quick').getByRole('button', { name: /Maya/ }).click();
await page.locator('.quick').getByRole('button', { name: /Theo/ }).click();
await tap(page.getByRole('radio', { name: 'Big Pig' }));
await tap(page.getByRole('radio', { name: '50' }));
await tap(page.getByRole('radio', { name: 'Last turns' }));
await page.getByRole('button', { name: /Start game/ }).click();
await page.waitForSelector("text=Maya's turn");
await tap(page.getByRole('radio', { name: 'My dice' }));
await tap(page.getByRole('button', { name: 'Rolled double 6s' }));
await tap(page.getByRole('button', { name: 'Rolled double 1s' }));
await expect((await page.locator('.tt .num').innerText()) === '49', 'big pig: double 6s are 24 and double 1s are 25');
await tap(page.getByRole('button', { name: 'Rolled 4' }));
await tap(page.getByRole('button', { name: /Hold · bank 53/ }));
await page.waitForSelector("text=Theo's turn");
await expect((await page.locator('.hint').innerText()).includes('Last turn'), 'pig: last turns for everyone else after someone reaches the target');
await tap(page.getByRole('button', { name: 'Rolled a single 1' }));
await page.getByRole('button', { name: 'Finish game' }).click();
await page.waitForSelector('text=Maya wins');
await expect(true, 'pig: the game ends after the last turns');

// ---------- Chicago ----------
await page.goto(base + '#/');
await page.getByRole('button', { name: /^Chicago/ }).click();
await page.getByRole('button', { name: 'New game' }).click();
await page.locator('.quick').getByRole('button', { name: /Maya/ }).click();
await page.locator('.quick').getByRole('button', { name: /Theo/ }).click();
await page.getByRole('button', { name: /Start game/ }).click();
await page.waitForSelector('text=Who rolled 2?');
await tap(page.getByRole('button', { name: 'Maya rolled 2' }));
await expect((await page.locator('.pc', { hasText: 'Maya' }).locator('.sub').innerText()) === '2 total', 'chicago: a hit scores the round number');
await page.getByRole('button', { name: /Next round/ }).click();
await page.waitForSelector('text=Who rolled 3?');
await tap(page.getByRole('radio', { name: 'On-screen dice' }));
await page.waitForSelector("text=Maya's roll");
await tap(page.getByRole('button', { name: /^Roll the dice/ }));
await page.waitForSelector("text=Theo's roll");
await tap(page.getByRole('button', { name: 'Undo', exact: true }));
await page.waitForSelector("text=Maya's roll");
await expect(true, 'chicago: the same seat order every round, and undo takes back the last roll');
await tap(page.getByRole('button', { name: /^Roll the dice/ }));
await page.waitForSelector("text=Theo's roll");
await tap(page.getByRole('button', { name: /^Roll the dice/ }));
await page.getByRole('button', { name: /Next round/ }).waitFor();
await page.waitForTimeout(1200);
await shot('32-chicago');
await expect((await page.locator('.pc .sub').allInnerTexts()).every((t) => t.includes('rolled')), 'chicago: on-screen dice roll for each player in turn');
await tap(page.getByRole('radio', { name: 'My dice' }));
for (let i = 0; i < 9; i++) await page.getByRole('button', { name: /Next round/ }).click();
await page.waitForSelector('text=Who rolled 12?');
await page.getByRole('button', { name: 'Finish game' }).click();
await page.waitForSelector('text=Final scores');
await expect(true, 'chicago: 11 rounds, 2 to 12');

await page.goto(base + '#/g/chicago/new');
await page.locator('.quick').getByRole('button', { name: /Maya/ }).click();
await page.locator('.quick').getByRole('button', { name: /Theo/ }).click();
await tap(page.getByRole('radio', { name: 'Three' }));
await tap(page.getByRole('switch', { name: 'First to roll it' }));
await page.getByRole('button', { name: /Start game/ }).click();
await page.waitForSelector('text=Who rolled 2 first?');
await tap(page.getByRole('radio', { name: 'My dice' }));
await tap(page.getByRole('button', { name: 'Maya rolled 2' }));
await tap(page.getByRole('button', { name: 'Theo rolled 2' }));
await expect((await page.getByRole('button', { name: 'Maya rolled 2' }).getAttribute('aria-pressed')) === 'false', 'chicago race: only one player scores');
await page.getByRole('button', { name: /Next round/ }).click();
await page.waitForSelector('text=Round 2 of 11');
await tap(page.getByRole('radio', { name: 'On-screen dice' }));
await page.locator('.who-rolls').waitFor();
const raceWho = await page.locator('.who-rolls').innerText();
await expect(raceWho.startsWith("Theo's roll") && raceWho.endsWith('roll 1'), `chicago race: Theo starts round 2 (${raceWho})`);
await expect((await page.locator('.dice .die').count()) === 3, 'chicago: three dice, and the first roller moves round');

// ---------- arrange games ----------
await page.goto(base + '#/');
await page.getByRole('button', { name: 'Settings' }).click();
await page.getByRole('button', { name: 'Arrange games' }).click();
await page.waitForSelector('text=Drag to change the order');
await page.getByRole('switch', { name: 'Show Skull King on the home screen' }).click();
for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Move Any game up' }).click();
await shot('24-arrange');
await page.getByRole('button', { name: 'Back' }).click();
await page.waitForSelector('.gtile');
const tiles = await page.locator('.gtile h2').allInnerTexts();
await expect(!tiles.includes('Skull King'), 'hidden game leaves the home screen');
await expect(tiles.indexOf('Any game') < tiles.indexOf('Qwixx'), `games can be reordered (${tiles.join(', ')})`);
// Long-press a tile to hide it
const bankTile = page.locator('.gtile', { hasText: 'Bank' });
const bb = await bankTile.boundingBox();
await page.mouse.move(bb.x + 40, bb.y + 30);
await page.mouse.down();
await page.waitForTimeout(700);
await page.mouse.up();
await page.locator('.bsheet').getByRole('button', { name: 'Hide from home' }).click();
await page.waitForTimeout(300);
await expect((await page.locator('.gtile', { hasText: 'Bank' }).count()) === 0, 'long-press a tile to hide it');
// Put things back for the rest of the run
await page.goto(base + '#/arrange');
await page.getByRole('switch', { name: 'Show Skull King on the home screen' }).click();
await page.getByRole('switch', { name: 'Show Bank on the home screen' }).click();

// ---------- long-press an in-progress game on home ----------
await page.goto(base + '#/');
const card = page.locator('.resume', { hasText: 'Bank in progress' });
await card.waitFor();
const box = await card.boundingBox();
await page.mouse.move(box.x + 60, box.y + 30);
await page.mouse.down();
await page.waitForTimeout(700);
await page.mouse.up();
await page.locator('.bsheet').getByRole('button', { name: 'Delete game' }).click();
await shot('18-home-delete');
await page.locator('.bsheet').getByRole('button', { name: 'Delete', exact: true }).click();
await page.waitForTimeout(400);
await expect((await page.locator('.resume', { hasText: 'Bank in progress' }).count()) === 0, 'long-press deletes a game in progress from home');

// ---------- offline ----------
await page.goto(base + '#/');
await page.waitForTimeout(1500);
await ctx.setOffline(true);
await page.reload();
await page.waitForSelector('text=Final Score');
await page.getByRole('button', { name: /Flip 7/ }).click();
await expect(page.waitForSelector('text=Past games').then(() => true), 'works offline with saved history');
await shot('12-offline-f7home');

await expect(errors.length === 0, `no console errors ${errors.join(' | ')}`);
await browser.close();
