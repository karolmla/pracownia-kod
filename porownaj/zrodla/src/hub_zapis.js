/* ---------- Miejsce zapisu plików: Dysk Google / Dysk Google i Synology / Synology (od wersji 96) ----------
   Jedno ustawienie dla wszystkich aplikacji Pracowni i dla wyników z ChatGPT. Ustawienie trzyma skrypt Google
   (wersja 9 i nowsze), bo to on decyduje, do którego folderu trafia plik. Synology pobiera pliki z folderu
   „Pracownia Fotoksiążki/Synology” na Dysku (zadanie Cloud Sync na serwerze, tylko pobieranie).
   Na Dysku każdy plik z Pracowni i z ChatGPT idzie sam do kosza po 14 dniach (przy „Synology” — po 48 godzinach). */
var MIEJSCE=(function(){
  var OPISY={
    dysk:['Dysk Google','Pliki na Dysku Google. Po 2 tygodniach same idą do kosza (z kosza da się je przywrócić przez 30 dni).'],
    oba:['Dysk Google i Synology','Na Dysku 2 tygodnie, a kopia trafia do Twojego prywatnego miejsca w Synology Photos i tam zostaje.'],
    synology:['Synology','Kopia w Twoim prywatnym Synology Photos. Na Dysku plik czeka tylko 2 dni, aż serwer go pobierze, potem idzie do kosza.']
  };
  var biezace=null,wersjaOk=null;
  function zapamietane(){try{var m=localStorage.getItem('pracownia.miejsce');return OPISY[m]?m:'dysk';}catch(e){return 'dysk';}}
  function zapamietaj(m){try{localStorage.setItem('pracownia.miejsce',m);}catch(e){}}
  var box=document.createElement('div');box.className='mz';box.id='miejsceZapisu';
  box.innerHTML='<h4 class="mz-t">Gdzie zapisywać pliki</h4>'+
    '<div class="seg mz-seg" role="radiogroup" aria-label="Miejsce zapisu plików">'+
    Object.keys(OPISY).map(function(k){return '<button type="button" role="radio" data-miejsce="'+k+'" aria-checked="false">'+OPISY[k][0]+'</button>';}).join('')+'</div>'+
    '<p class="mz-o" id="mzOpis"></p><p class="mz-s" id="mzStan" role="status" aria-live="polite"></p>'+
    '<p class="mz-x">Dotyczy wszystkich aplikacji Pracowni i wyników z ChatGPT. Nie dotyczy linków na 7 dni ani kopii do porównania (24 godziny). Na Synology pliki trafiają do folderów „Gemini” i „ChatGPT”, widocznych tylko dla Ciebie.</p>';
  var css=document.createElement('style');
  css.textContent='.mz{margin:16px 0 6px;padding:14px 0 0;border-top:1px solid var(--edge,rgba(0,0,0,.12))}.mz-t{margin:0 0 10px;font:700 15px/1.3 var(--sans,inherit)}'+
    '.mz-seg{display:flex;flex-wrap:wrap;max-width:100%}.mz-seg button{flex:1 1 auto;min-height:44px}.mz-seg button:disabled{opacity:.45;cursor:not-allowed}'+
    '.mz-o{margin:10px 0 0;font-size:14px}.mz-s{margin:6px 0 0;font-size:13.5px;color:var(--ink-soft,#555)}.mz-s.err{color:#b3261e}.mz-s.ok{color:#2e7d32}.mz-x{margin:8px 0 0;font-size:12.5px;color:var(--ink-soft,#666)}';
  document.head.appendChild(css);
  var ao=document.getElementById('autoOpt');
  if(ao&&ao.parentNode)ao.parentNode.insertBefore(box,ao.nextSibling);
  function stan(t,c){var e=document.getElementById('mzStan');if(e){e.textContent=t||'';e.className='mz-s '+(c||'');}}
  function pokaz(){
    var m=biezace||zapamietane(),s=srv(),gotowe=!!(s&&s.url&&s.mode==='dysk');
    box.querySelectorAll('[data-miejsce]').forEach(function(b){
      var k=b.getAttribute('data-miejsce');b.setAttribute('aria-checked',String(k===m));
      b.disabled=!gotowe||(wersjaOk===false&&k!=='dysk');
    });
    var o=document.getElementById('mzOpis');if(o)o.textContent=OPISY[m][1];
    if(!gotowe)stan('Najpierw ustaw zapis na Dysk Google (wyżej).');
    else if(wersjaOk===false)stan('Synology wymaga skryptu Google w wersji 9 — zainstaluje się sam w nocy, nic nie musisz robić.');
  }
  function odswiez(){
    var s=srv();if(!s||!s.url||s.mode!=='dysk'){pokaz();return;}
    gasPost(s.url,{akcja:'test',kod:s.kod||''}).then(function(r){
      if(r&&r.ok&&r.miejsce){biezace=r.miejsce;wersjaOk=true;zapamietaj(r.miejsce);stan('Teraz: '+OPISY[r.miejsce][0]+'.');}
      else if(r&&r.ok){wersjaOk=false;biezace='dysk';}
      pokaz();
    },function(){pokaz();});
  }
  box.addEventListener('click',function(ev){
    var b=ev.target.closest&&ev.target.closest('[data-miejsce]');if(!b||b.disabled)return;
    var m=b.getAttribute('data-miejsce'),s=srv(),bylo=biezace||zapamietane();
    if(m===bylo)return;
    biezace=m;pokaz();stan('Zapisuję ustawienie…');
    gasPost(s.url,{akcja:'ustawienia',kod:s.kod||'',miejsce:m}).then(function(r){
      if(r&&r.ok){biezace=r.miejsce;zapamietaj(r.miejsce);pokaz();
        stan('Zapisano: '+OPISY[r.miejsce][0]+'.'+(r.miejsce==='dysk'?'':' Pliki trafiają do „'+(r.folderNas||'Pracownia Fotoksiążki/Synology')+'”.'),'ok');
        try{snd('done');}catch(e){}}
      else{biezace=bylo;pokaz();stan('Skrypt nie zapisał ustawienia: '+((r&&r.error)||'błąd')+'.','err');try{snd('warn');}catch(e){}}
    },function(e){biezace=bylo;pokaz();stan('Brak połączenia ze skryptem ('+e.message+'). Spróbuj jeszcze raz.','err');});
  });
  pokaz();
  setTimeout(odswiez,1500);
  return {odswiez:odswiez,pokaz:pokaz,biezace:function(){return biezace||zapamietane();}};
})();

