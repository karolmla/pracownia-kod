/* Buduje nową wersję Pracowni z najnowszej z GitHuba + „Porównaj AI”.
   node build.js <wejście pracownia.js> <wyjście pracownia.js> <numer> <data dd.mm.rrrr>
   Każda zmiana szuka dokładnego miejsca, które musi wystąpić raz — inaczej budowa się zatrzymuje (nic nie zgaduje). */
'use strict';
const fs = require('fs'), path = require('path');
const [, , WE, WY, NR, DATA] = process.argv;
if (!WE || !WY || !NR || !/^\d{2}\.\d{2}\.\d{4}$/.test(DATA || '')) { console.error('użycie: node build.js we.js wy.js 94 25.12.2026'); process.exit(2); }
const SRC = path.join(__dirname, 'src');
let s = fs.readFileSync(WE, 'utf8');
function raz(stare, nowe, opis) {
  const n = s.split(stare).length - 1;
  if (n !== 1) throw new Error('kotwica „' + opis + '” występuje ' + n + ' razy');
  s = s.replace(stare, () => nowe);
}
function wzorRaz(re, nowe, opis) {
  const m = s.match(new RegExp(re.source, 'g')) || [];
  if (m.length !== 1) throw new Error('wzór „' + opis + '” występuje ' + m.length + ' razy');
  s = s.replace(re, nowe);
}
if (s.indexOf('var POR=(function(){') >= 0) throw new Error('ta Pracownia ma już Porównaj AI');

/* 1. numer wersji (nagłówek i menu) */
wzorRaz(/  Wersja: \d{1,2}\.\d{1,2}\.\d{4} \(\d+\)/, '  Wersja: ' + DATA + ' (' + NR + ')', 'wersja w nagłówku');
wzorRaz(/Wersja Pracowni: \d{1,2}\.\d{1,2}\.\d{4} \(\d+\)/, 'Wersja Pracowni: ' + DATA + ' (' + NR + ')', 'wersja w menu');
raz('Odbitki, Generator obrazów z Generatorem przykładów).', 'Odbitki, Porównaj AI, Generator obrazów z Generatorem przykładów).', 'lista aplikacji w nagłówku');
raz('Cztery narzędzia do jednej książki.', 'Pięć narzędzi do jednej książki.', 'wstęp menu');

/* 2. kod zakładki (iframe jak pozostałe aplikacje) */
const html = fs.readFileSync(path.join(SRC, 'porownaj.html'), 'utf8');
const linie = s.split('\n'), iDruk = linie.findIndex((l) => l.startsWith('"druk": '));
if (iDruk < 0 || linie.filter((l) => l.startsWith('"druk": ')).length !== 1) throw new Error('nie ma kodu Odbitek w __PRACOWNIA_SRC');
linie.splice(iDruk + 1, 0, '"porownaj": ' + JSON.stringify(html) + ',');
s = linie.join('\n');

/* 3. ilustracja kafla */
const art = fs.readFileSync(path.join(__dirname, 'art', 'porownaj.webp')).toString('base64');
const img = '<img src="data:image/webp;base64,' + art + '" width="636" height="231" alt="Tablet ze zdjęciem podzielonym suwakiem na A i B, obok odbitki" decoding="async">';
{
  const a = s.indexOf('\nvar ART={'), b = s.indexOf('\n', a + 1);
  if (a < 0 || s.indexOf('\nvar ART={', a + 1) >= 0) throw new Error('ART');
  const line = s.slice(a + 1, b);
  if (!/"\};$/.test(line)) throw new Error('koniec ART');
  s = s.slice(0, a + 1) + line.slice(0, -2) + ', "porownaj": ' + JSON.stringify(img) + '};' + s.slice(b);
}

/* 4. kafel w menu i przycisk w przełączniku — zaraz po Odbitkach */
raz("   out:'<b>Wynik:</b> PDF do druku w skali 1:1, z miarką kontrolną'},\n",
  "   out:'<b>Wynik:</b> PDF do druku w skali 1:1, z miarką kontrolną'},\n" +
  "  {id:'porownaj',short:'Porównaj',name:'Porównaj AI',\n" +
  "   text:'Ta sama odbitka z Gemini i z ChatGPT obok siebie, w jednym folderze na Dysku Google. Ty wybierasz lepszą — trafia do projektu Odbitek bez ponownego AI. Kopie do porównania same znikają po 24 godzinach.',\n" +
  "   out:'<b>Wynik:</b> wybrany obraz w projekcie Odbitek i jego kopia na Dysku, dalej zwykły PDF z Odbitek'},\n", 'APPS: Odbitki');
raz("var PODF={ramki:'Ramki',okladka:'Okładka',druk:'Odbitki',", "var PODF={ramki:'Ramki',okladka:'Okładka',druk:'Odbitki',porownaj:'Porównaj AI - pliki',", 'PODF');

/* 5. moduł Porównaj AI w Pracowni + dodatek do Odbitek */
raz('/* ---------- budowa menu i przełącznika ---------- */', fs.readFileSync(path.join(SRC, 'hub_por.js'), 'utf8') + '\n' +
    (fs.existsSync(path.join(SRC, 'hub_zapis.js')) ? fs.readFileSync(path.join(SRC, 'hub_zapis.js'), 'utf8') + '\n' : '') +
    '/* ---------- budowa menu i przełącznika ---------- */', 'budowa menu');
raz('function buildDoc(id){\n  var html=decode(id);\n', 'function buildDoc(id){\n  var html=decode(id);\n  if(id===\'druk\')html=ODB.patch(html);   /* Porównaj AI: dodatek do Odbitek wstawiany przy otwarciu (kod Odbitek w pliku bez zmian) */\n', 'buildDoc');
raz('window.__PRACOWNIA={ev:ev,go:go,', 'window.__PRACOWNIA={ev:ev,go:go,por:POR,odbPor:ODB,current:function(){return current;},', '__PRACOWNIA');
raz('  if(current){ensureFrame(current).classList.add(\'on\');}\n', '  if(current){ensureFrame(current).classList.add(\'on\');}\n  if(current===\'porownaj\')POR.odswiez();else POR.planuj();\n', 'go');
raz('MODELE.check();\nsetInterval(function(){MODELE.check();},10*60000);\n', 'MODELE.check();\nPOR.start();\nsetInterval(function(){MODELE.check();},10*60000);\n', 'start');

/* 6. okienko „Skąd wziąć zdjęcia?” w każdej aplikacji: trzecia ikonka „Wybrane z Porównaj AI” (gdy coś wybrano) */
raz("data-co=\"gp\">'+IK_GP+'<span><b>Zdjęcia Google</b><small>'+(jedno?'Zdjęcie':'Zdjęcia')+' z Twojego konta Google</small></span></button>'+",
  "data-co=\"gp\">'+IK_GP+'<span><b>Zdjęcia Google</b><small>'+(jedno?'Zdjęcie':'Zdjęcia')+' z Twojego konta Google</small></span></button>'+\n" +
  "        '<button class=\"ik\" type=\"button\" data-co=\"wyb\" hidden>'+IK_WYB+'<span><b>Wybrane z Porównaj AI</b><small>Pełne pliki wybrane w porównaniu Gemini i ChatGPT</small></span></button>'+", 'ZDJ: ikonki');
raz("'<p class=\"blok\" role=\"status\" hidden>",
  "'<div class=\"wybl\" hidden><div class=\"wybs\"></div><div class=\"akcje\"><button class=\"fa pri wybok\" type=\"button\" disabled>Dodaj</button><button class=\"fa wybwr\" type=\"button\">Wróć</button></div></div>'+\n      '<p class=\"blok\" role=\"status\" hidden>", 'ZDJ: lista wybranych');
raz("'@media (max-width:370px){.dwa{grid-template-columns:1fr}",
  "'.dwa.trzy{grid-template-columns:1fr 1fr 1fr}@media (max-width:560px){.dwa.trzy{grid-template-columns:1fr 1fr}.dwa.trzy .ik[data-co=wyb]{grid-column:1/-1;min-height:0;flex-direction:row;gap:12px}.dwa.trzy .ik[data-co=wyb] svg{width:44px;height:44px}}'+\n" +
  "    '.wybs{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;margin:0 0 12px}.wybk{display:flex;flex-direction:column;gap:4px;padding:6px;border:1.5px solid rgba(72,83,76,.25);border-radius:10px;background:#fff;cursor:pointer;font:600 12px/1.3 Inter,sans-serif;color:#1C201B;text-align:left}.wybk[aria-pressed=true]{border-color:#C1401F;box-shadow:0 0 0 1px #C1401F}.wybk small{font-weight:400;color:#59635B}.wth{display:block;aspect-ratio:1;border-radius:6px;background:#E3E5DC center/contain no-repeat}'+\n" +
  "    '@media (max-width:370px){.dwa{grid-template-columns:1fr}", 'ZDJ: CSS');
raz("    o.q('[data-co=\"gp\"]').addEventListener('click',function(){google(o);});\n",
  "    o.q('[data-co=\"gp\"]').addEventListener('click',function(){google(o);});\n    porWyb(o);   /* [Porównaj AI] */\n", 'ZDJ: wybor');
raz("    if(o.pobieranie)PracowniaCzas.hide('zdjecia');\n",
  "    if(o.porU)o.porU.forEach(function(u){try{URL.revokeObjectURL(u);}catch(e){}});\n    if(o.pobieranie)PracowniaCzas.hide('zdjecia');\n", 'ZDJ: zamknij');
raz('  function kopiuj(o){', fs.readFileSync(path.join(SRC, 'zdj_por.js'), 'utf8') + '\n  function kopiuj(o){', 'ZDJ: funkcje');

fs.writeFileSync(WY, s);
console.log('zbudowano ' + WY + ' — wersja ' + DATA + ' (' + NR + '), ' + (s.length / 1048576).toFixed(2) + ' MB');
