/* ---------- Porównaj AI (od wersji 94) ----------
   Ta sama odbitka z Gemini (A, z Odbitek) i z ChatGPT (B) — obok siebie, w jednym folderze na Dysku Google
   („Pracownia Fotoksiążki/Porównaj AI/…”, skrypt Google od wersji 7). Ty wybierasz lepszy wynik: jego pełny plik
   zostaje w pamięci Pracowni (IndexedDB „pracownia-porownaj”, magazyn „wyb”), trafia do projektu Odbitek
   (jako wynik dla tego zdjęcia i formatu, bez ponownego AI) i jako kopia do „Odbitki/Wybrane z Porównaj AI”.
   Kopie do porównania (A, B, kopia oryginału, zlecenie) wygasają 24 h po utworzeniu: na Dysku usuwa je skrypt
   (także przy zamkniętej Pracowni), w pamięci tego urządzenia — Pracownia (gdy jest otwarta: co minutę i przy starcie).
   Rekord wyniku: comparison-v1 (porownaj/comparison-v1.md w repozytorium). Nic tu nie uruchamia modeli AI:
   odświeżanie listy tylko czyta pliki z folderu. */
var POR=(function(){
  var NAZWA='pracownia-porownaj',DAY=24*3600000,dbp=null,subs=[],skew=0,tPoll=0,ostatnio=0,pyta=false,kolejkaPob=[],pobiera=null,postep={};
  var DOST={gemini:'Gemini',chatgpt:'ChatGPT'},LITERA={gemini:'A',chatgpt:'B'};
  var st={dysk:'?',wersja:0,blad:'',folder:'',sprawdzono:0,odbitki:{ok:null,powod:''}};
  /* --- pamięć na urządzeniu --- */
  function db(){
    if(dbp)return dbp;
    dbp=new Promise(function(ok,nie){
      var r;try{r=indexedDB.open(NAZWA,1);}catch(e){nie(e);return;}
      r.onupgradeneeded=function(){var d=r.result;
        [['por','comparison_id'],['war','variant_id'],['ory','comparison_id'],['wyb','id']].forEach(function(s){if(!d.objectStoreNames.contains(s[0]))d.createObjectStore(s[0],{keyPath:s[1]});});};
      r.onsuccess=function(){ok(r.result);};
      r.onerror=function(){nie(r.error||new Error('pamięć niedostępna'));};
      r.onblocked=function(){nie(new Error('pamięć zajęta'));};
    });
    dbp.catch(function(){dbp=null;});
    return dbp;
  }
  function tx(mag,tryb,fn){return db().then(function(d){return new Promise(function(ok,nie){
    var t;try{t=d.transaction(mag,tryb);}catch(e){nie(e);return;}
    var q=fn(t.objectStore(mag));t.oncomplete=function(){ok(q&&q.result);};t.onerror=function(){nie(t.error);};t.onabort=function(){nie(t.error||new Error('przerwano zapis'));};
  });});}
  function wszystkie(m){return tx(m,'readonly',function(s){return s.getAll();}).then(function(l){return l||[];});}
  function wez(m,k){return tx(m,'readonly',function(s){return s.get(k);});}
  function zapisz(m,v){return tx(m,'readwrite',function(s){return s.put(v);});}
  function usunR(m,k){return tx(m,'readwrite',function(s){return s.delete(k);});}
  /* --- pomocnicze --- */
  function teraz(){return Date.now()+skew;}
  function hexB(buf){var u=new Uint8Array(buf),s='';for(var i=0;i<u.length;i++)s+=(u[i]<16?'0':'')+u[i].toString(16);return s;}
  function shaBuf(buf){
    if(window.crypto&&crypto.subtle&&crypto.subtle.digest)return crypto.subtle.digest('SHA-256',buf).then(hexB);
    return Promise.resolve(sha256js(new Uint8Array(buf)));
  }
  /* zapasowe SHA-256 (gdy przeglądarka nie daje crypto.subtle) */
  function sha256js(m){
    var K=[1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298];
    var h=[1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225],l=m.length,n=((l+9+63)>>6)<<6,b=new Uint8Array(n),w=new Array(64),i,j;
    b.set(m);b[l]=128;var bits=l*8;for(i=0;i<8;i++)b[n-1-i]=i<4?(bits>>>(8*i))&255:Math.floor(bits/Math.pow(2,8*i))&255;
    for(var o=0;o<n;o+=64){
      for(i=0;i<16;i++)w[i]=(b[o+4*i]<<24)|(b[o+4*i+1]<<16)|(b[o+4*i+2]<<8)|b[o+4*i+3];
      for(i=16;i<64;i++){var x=w[i-15],y=w[i-2];w[i]=(((x>>>7|x<<25)^(x>>>18|x<<14)^(x>>>3))+w[i-7]+((y>>>17|y<<15)^(y>>>19|y<<13)^(y>>>10))+w[i-16])|0;}
      var a=h[0],c=h[1],d=h[2],e=h[3],f=h[4],g=h[5],k=h[6],q=h[7];
      for(j=0;j<64;j++){var t1=(q+((f>>>6|f<<26)^(f>>>11|f<<21)^(f>>>25|f<<7))+((f&g)^(~f&k))+K[j]+w[j])|0,t2=(((a>>>2|a<<30)^(a>>>13|a<<19)^(a>>>22|a<<10))+((a&c)^(a&d)^(c&d)))|0;q=k;k=g;g=f;f=(e+t1)|0;e=d;d=c;c=a;a=(t1+t2)|0;}
      h[0]=(h[0]+a)|0;h[1]=(h[1]+c)|0;h[2]=(h[2]+d)|0;h[3]=(h[3]+e)|0;h[4]=(h[4]+f)|0;h[5]=(h[5]+g)|0;h[6]=(h[6]+k)|0;h[7]=(h[7]+q)|0;
    }
    return h.map(function(v){return ('00000000'+(v>>>0).toString(16)).slice(-8);}).join('');
  }
  function bufZ(blob){return blob.arrayBuffer?blob.arrayBuffer():new Promise(function(ok,nie){var r=new FileReader();r.onload=function(){ok(r.result);};r.onerror=function(){nie(r.error);};r.readAsArrayBuffer(blob);});}
  function shaBlob(blob){return bufZ(blob).then(shaBuf);}
  function shaTekst(s){return shaBuf(new TextEncoder().encode(s).buffer);}
  /* kanoniczny JSON — tak samo jak skrypt Google (porKanon) i porownaj-klient.js */
  function kanon(v){
    if(v===null)return 'null';
    if(typeof v==='string')return JSON.stringify(v.normalize('NFC'));
    if(typeof v==='number'){if(!isFinite(v))throw new Error('liczba spoza zakresu');return JSON.stringify(v);}
    if(typeof v==='boolean')return v?'true':'false';
    if(Array.isArray(v))return '['+v.map(kanon).join(',')+']';
    var k=Object.keys(v).map(function(x){return [x.normalize('NFC'),x];}).sort(function(a,b){return a[0]<b[0]?-1:a[0]>b[0]?1:0;});
    return '{'+k.map(function(x){return JSON.stringify(x[0])+':'+kanon(v[x[1]]);}).join(',')+'}';
  }
  function dataUrlBlob(u){var m=/^data:([^;,]+)?(;base64)?,(.*)$/.exec(u||'');if(!m)throw new Error('nieprawidłowy obraz');
    var bin=m[2]?atob(m[3]):decodeURIComponent(m[3]),a=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type:m[1]||'application/octet-stream'});}
  function blobDataUrl(b){return new Promise(function(ok,nie){var r=new FileReader();r.onload=function(){ok(String(r.result));};r.onerror=function(){nie(r.error);};r.readAsDataURL(b);});}
  function wymiary(blob){
    if(window.createImageBitmap)return createImageBitmap(blob).then(function(b){var o={w:b.width,h:b.height};if(b.close)b.close();return o;},function(){return wymiaryImg(blob);});
    return wymiaryImg(blob);
  }
  function wymiaryImg(blob){return new Promise(function(ok,nie){var u=URL.createObjectURL(blob),im=new Image();im.onload=function(){ok({w:im.naturalWidth,h:im.naturalHeight});URL.revokeObjectURL(u);};im.onerror=function(){URL.revokeObjectURL(u);nie(new Error('to nie jest obraz, który da się otworzyć'));};im.src=u;});}
  function miniatura(blob){return new Promise(function(ok){var u=URL.createObjectURL(blob),im=new Image();im.onload=function(){
    var s=Math.min(1,480/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*s));c.height=Math.max(1,Math.round(im.naturalHeight*s));
    var x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',0.82));};
    im.onerror=function(){URL.revokeObjectURL(u);ok('');};im.src=u;});}
  function mimeOk(t){t=String(t||'').toLowerCase().replace('image/jpg','image/jpeg');return /^image\/(png|jpeg|webp)$/.test(t)?t:'';}
  function bezpiecznaNazwa(s){return String(s||'').replace(/[\\\/:*?"<>|\u0000-\u001f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,80)||'zdjecie';}
  function rozsz(t){return t==='image/png'?'png':t==='image/webp'?'webp':'jpg';}
  function powiadom(){subs.slice().forEach(function(f){try{f();}catch(e){}});}
  /* --- skrypt Google --- */
  function dysk(){var s=srv();return s&&s.url&&s.mode==='dysk'?s:null;}
  function wyslij(akcja,o){var s=dysk();if(!s)return Promise.reject(new Error('zapis na Dysk Google nie jest ustawiony'));
    return gasPost(s.url,Object.assign({akcja:akcja,kod:s.kod||''},o||{}));}
  function wyslijPlik(blob,por,nazwa,naPostep){
    var s=dysk(),total=blob.size,od=0,sesja='',proby=0;
    if(!s)return Promise.reject(new Error('zapis na Dysk Google nie jest ustawiony'));
    function czesc(){
      var kaw=blob.slice(od,Math.min(total,od+CH));
      return readB64(kaw).then(function(b64){return gasPost(s.url,{akcja:'czesc',kod:s.kod||'',sesja:sesja,od:od,rozmiar:total,dane:b64,por:por});})
        .then(function(r){if(!r.ok)throw new Error(r.error||'Dysk odrzucił część pliku');od+=kaw.size;proby=0;if(naPostep)naPostep(total?od/total:1);return r.gotowe?r:czesc();},ponow);
    }
    function ponow(e){
      if(++proby>3||/SHA-256|nie ma takiego|wygasło|nieprawidłow/.test(String(e&&e.message)))throw e;
      return new Promise(function(ok){setTimeout(ok,1500*proby);}).then(function(){return gasPost(s.url,{akcja:'stan',kod:s.kod||'',sesja:sesja,rozmiar:total,por:por});})
        .then(function(r){if(!r.ok)throw new Error(r.error||'błąd');if(r.gotowe)return r;od=r.odebrano||0;return czesc();},ponow);
    }
    return gasPost(s.url,{akcja:'start',kod:s.kod||'',nazwa:nazwa,typ:blob.type||'application/octet-stream',rozmiar:total,por:por})
      .then(function(j){if(!j.ok)throw new Error(j.error||'Dysk odmówił');if(j.duplikat)return j;sesja=j.sesja;return czesc();});
  }
  function pobierzZDysku(id,rozmiar,naPostep){
    var czesci=[],od=0;
    function krok(){return wyslij('por_pobierz',{id:id,od:od,ile:6*1024*1024}).then(function(r){
      if(!r.ok){var e=new Error(r.error||'Dysk nie oddał pliku');e.wygaslo=!!r.wygaslo;throw e;}
      var bin=atob(r.dane||''),a=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);
      czesci.push(a);od+=a.length;rozmiar=r.rozmiar;if(naPostep)naPostep(rozmiar?od/rozmiar:1);
      if(od<rozmiar&&a.length)return krok();
      return new Blob(czesci,{type:r.typ||'application/octet-stream'});
    });}
    return krok();
  }
  /* --- stan wspólnego folderu --- */
  function opisStanu(){return st;}
  function wygasl(w){return !(Date.parse(w.expires_at)>teraz());}
  /* --- odświeżanie (tylko odczyt folderu na Dysku; żadnych modeli AI) --- */
  function odswiez(){
    if(pyta)return pyta;
    if(!dysk()){st.dysk='brak';st.blad='';powiadom();return Promise.resolve();}
    pyta=wyslij('por_lista',{}).then(function(r){
      ostatnio=Date.now();st.sprawdzono=ostatnio;
      if(!r.ok){
        if(/nieznana akcja/.test(r.error||'')){st.dysk='stary';st.blad='';}
        else{st.dysk='blad';st.blad=r.error||'błąd';}
        return;
      }
      st.dysk='ok';st.wersja=r.wersja||7;st.blad='';st.folder=(r.folder&&r.folder.link)||'';
      if(r.teraz)skew=r.teraz-Date.now();
      return scal(r.porownania||[]);
    },function(e){st.dysk='blad';st.blad=e.message;}).then(function(){pyta=null;powiadom();planuj();},function(){pyta=null;powiadom();planuj();});
    return pyta;
  }
  function scal(lista){
    return Promise.all([wszystkie('por'),wszystkie('war')]).then(function(x){
      var lp={},lw={},zmiany=[];x[0].forEach(function(p){lp[p.comparison_id]=p;});x[1].forEach(function(w){lw[w.variant_id]=w;});
      var naSerwerze={};
      lista.forEach(function(s){
        var p=lp[s.comparison_id]||{comparison_id:s.comparison_id,zrodlo:null,wybor:null};
        p.source_sha256=s.source_sha256;p.settings_hash=s.settings_hash;p.settings=s.settings||p.settings||null;p.nazwa=s.nazwa||p.nazwa;p.format=s.format||p.format||'';
        p.utworzono=Date.parse(s.utworzono)||p.utworzono;p.wygasa=Date.parse(s.wygasa)||p.wygasa;p.folderId=s.folderId;p.link=s.link;p.lokalne=false;p.dysk=true;
        p.oryginalId=s.oryginal?s.oryginal.id:'';p.oryginalWygasa=s.oryginal?Date.parse(s.oryginal.wygasa):0;
        if(s.wybrano&&!p.wyborDysk)p.wyborDysk=s.wybrano;
        zmiany.push(zapisz('por',p));
        (s.warianty||[]).forEach(function(v){
          naSerwerze[v.variant_id]=1;
          var w=lw[v.variant_id]||{};
          ['schema_version','comparison_id','source_sha256','settings_hash','variant_id','provider','created_at','expires_at','asset_ref','asset_sha256','mime_type','width','height'].forEach(function(k){w[k]=v[k];});
          w.nazwa=v.nazwa||w.nazwa;w.rozmiar=v.rozmiar||w.rozmiar;w.link=v.link||'';w.dysk=true;
          zmiany.push(zapisz('war',w));
          if(!w.blob)dociagnij(w.variant_id);
        });
      });
      /* wynik, którego folder już nie podaje (wygasł albo usunięty na Dysku): znika też tutaj */
      x[1].forEach(function(w){if(w.dysk&&!naSerwerze[w.variant_id])zmiany.push(usunR('war',w.variant_id));});
      return Promise.all(zmiany);
    });
  }
  /* pełne pliki pobierane po kolei (do podglądu potrzebny jest cały plik) */
  function dociagnij(vid){if(kolejkaPob.indexOf(vid)<0&&pobiera!==vid)kolejkaPob.push(vid);if(!pobiera)nastepnyPob();}
  function nastepnyPob(){
    var vid=kolejkaPob.shift();if(!vid){pobiera=null;return;}
    pobiera=vid;
    wez('war',vid).then(function(w){
      if(!w||w.blob||wygasl(w)||!/^drive:/.test(w.asset_ref||''))return;
      postep[vid]=0;powiadom();
      return pobierzZDysku(w.asset_ref.slice(6),w.rozmiar,function(p){postep[vid]=p;powiadom();}).then(function(b){
        return shaBlob(b).then(function(h){
          if(h!==w.asset_sha256)throw new Error('pobrany plik ma inną sumę SHA-256 niż rekord');
          return Promise.all([wymiary(b),miniatura(b)]).then(function(r){
            return wez('war',vid).then(function(w2){if(!w2)return;w2.blob=b;w2.mime_real=b.type||w2.mime_type;w2.w_real=r[0].w;w2.h_real=r[0].h;w2.thumb=r[1];w2.blad='';return zapisz('war',w2);});
          });
        });
      }).catch(function(e){return wez('war',vid).then(function(w2){if(w2){w2.blad=e.message;return zapisz('war',w2);}});});
    }).then(fin,fin);
    function fin(){delete postep[vid];pobiera=null;powiadom();setTimeout(nastepnyPob,50);}
  }
  /* --- sprzątanie pamięci urządzenia: kopie po terminie znikają (wybrane zostają) --- */
  function sprzataj(){
    return Promise.all([wszystkie('por'),wszystkie('war'),wszystkie('ory')]).then(function(x){
      var t=teraz(),zyje={},op=[];
      x[1].forEach(function(w){if(!(Date.parse(w.expires_at)>t))op.push(usunR('war',w.variant_id));else zyje[w.comparison_id]=1;});
      x[0].forEach(function(p){if(!zyje[p.comparison_id]&&!(p.wygasa>t)){op.push(usunR('por',p.comparison_id));op.push(usunR('ory',p.comparison_id));}});
      x[2].forEach(function(o){if(!(o.wygasa>t)&&!zyje[o.comparison_id])op.push(usunR('ory',o.comparison_id));});
      return Promise.all(op).then(function(){if(op.length)powiadom();});
    }).catch(function(){});
  }
  /* --- jak często pytać folder: zakładka otwarta i czeka na wynik — co 30 s; otwarta — co 2 min; w tle — co 5 min --- */
  function planuj(){
    clearTimeout(tPoll);if(!dysk())return;
    wszystkie('por').then(function(l){
      var t=teraz(),zyje=l.filter(function(p){return p.wygasa>t||p.dysk;});
      return wszystkie('war').then(function(w){
        var czeka=zyje.some(function(p){var d={};w.forEach(function(v){if(v.comparison_id===p.comparison_id&&!wygasl(v))d[v.provider]=1;});return !(d.gemini&&d.chatgpt)&&!p.wybor;});
        var widac=current==='porownaj'&&document.visibilityState==='visible';
        var co=widac?(czeka?30000:120000):(zyje.length?300000:0);
        if(co)tPoll=setTimeout(odswiez,co);
      });
    }).catch(function(){});
  }
  /* --- widok dla zakładki --- */
  function lista(){
    return Promise.all([wszystkie('por'),wszystkie('war'),wszystkie('wyb'),wszystkie('ory')]).then(function(x){
      var t=teraz(),ory={};x[3].forEach(function(o){ory[o.comparison_id]=o;});
      return x[0].map(function(p){
        var war=x[1].filter(function(w){return w.comparison_id===p.comparison_id&&!wygasl(w);}).sort(function(a,b){return a.created_at<b.created_at?-1:1;});
        var o={comparison_id:p.comparison_id,nazwa:p.nazwa,format:p.format,settings:p.settings,utworzono:p.utworzono,wygasa:p.wygasa,lokalne:!!p.lokalne,link:p.link||'',
          zrodlo:p.zrodlo,wybor:p.wybor||null,wyborDysk:p.wyborDysk||'',teraz:t,
          oryginal:!!(ory[p.comparison_id]&&ory[p.comparison_id].blob)||!!(p.oryginalId&&p.oryginalWygasa>t),
          warianty:{gemini:[],chatgpt:[]},wybrane:x[2].filter(function(k){return k.comparison_id===p.comparison_id;}).map(function(k){return {id:k.id,provider:k.provider,variant_id:k.variant_id,odbitki:k.odbitki,dysk:k.dysk};})};
        war.forEach(function(w){(o.warianty[w.provider]||(o.warianty[w.provider]=[])).push({variant_id:w.variant_id,provider:w.provider,created_at:w.created_at,expires_at:w.expires_at,
          width:w.width,height:w.height,w_real:w.w_real||0,h_real:w.h_real||0,mime:w.mime_real||w.mime_type,rozmiar:w.blob?w.blob.size:(w.rozmiar||0),thumb:w.thumb||'',
          plik:!!w.blob,postep:postep[w.variant_id],blad:w.blad||'',lokalny:!w.dysk,asset_sha256:w.asset_sha256,nazwa:w.nazwa||''});});
        return o;
      }).filter(function(o){return o.warianty.gemini.length||o.warianty.chatgpt.length||o.wygasa>t;}).sort(function(a,b){return b.utworzono-a.utworzono;});
    });
  }
  function plik(vid){
    return wez('war',vid).then(function(w){
      if(!w)throw new Error('nie ma tego wyniku');
      if(wygasl(w))throw new Error('ta kopia już wygasła (24 godziny od utworzenia)');
      if(w.blob)return w.blob;
      if(!/^drive:/.test(w.asset_ref||''))throw new Error('pliku nie ma na tym urządzeniu');
      return new Promise(function(ok,nie){
        var spr=function(){wez('war',vid).then(function(w2){if(w2&&w2.blob){ok(w2.blob);}else if(w2&&w2.blad&&pobiera!==vid&&kolejkaPob.indexOf(vid)<0){nie(new Error(w2.blad));}else setTimeout(spr,400);},nie);};
        dociagnij(vid);spr();
      });
    });
  }
  function oryginal(cid){
    return wez('ory',cid).then(function(o){
      if(o&&o.blob)return o.blob;
      return wez('por',cid).then(function(p){
        if(!p||!p.oryginalId||!(p.oryginalWygasa>teraz()))return null;
        return pobierzZDysku(p.oryginalId,0).then(function(b){return zapisz('ory',{comparison_id:cid,blob:b,wygasa:p.oryginalWygasa,name:p.nazwa}).then(function(){return b;});},function(){return null;});
      });
    });
  }
  /* --- nowe porównanie --- */
  function noweZDanych(o){
    /* o: {oryginal: Blob, settings, nazwa, format, zrodlo, data, wynikGemini: Blob|null} */
    var rek,ory=o.oryginal;
    return shaBlob(ory).then(function(src){
      var setHash;
      return shaTekst(kanon(o.settings)).then(function(sh){setHash=sh;return shaTekst(src+':'+sh);}).then(function(hc){
        var cid='cmp-'+hc.slice(0,24),t=teraz();
        rek={comparison_id:cid,source_sha256:src,settings_hash:setHash,settings:o.settings,nazwa:o.nazwa,format:o.format||'',utworzono:t,wygasa:t+DAY,zrodlo:o.zrodlo||null,data:o.data||'',lokalne:true,wybor:null};
        return wez('por',cid);
      });
    }).then(function(stary){
      if(stary){rek.wybor=stary.wybor;rek.utworzono=stary.utworzono;rek.wygasa=stary.wygasa;rek.link=stary.link;rek.folderId=stary.folderId;rek.dysk=stary.dysk;rek.lokalne=stary.lokalne;rek.oryginalId=stary.oryginalId;rek.oryginalWygasa=stary.oryginalWygasa;if(!rek.zrodlo)rek.zrodlo=stary.zrodlo;}
      if(!dysk()||st.dysk==='stary')return zapisz('por',rek);
      return wyslij('por_nowe',{porownanie:{source_sha256:rek.source_sha256,settings:rek.settings,settings_hash:rek.settings_hash,comparison_id:rek.comparison_id,nazwa:rek.nazwa,format:rek.format}}).then(function(r){
        if(!r.ok){if(/nieznana akcja/.test(r.error||'')){st.dysk='stary';return zapisz('por',rek);}throw new Error(r.error||'skrypt Google odmówił');}
        st.dysk='ok';var s=r.porownanie;
        rek.lokalne=false;rek.dysk=true;rek.folderId=s.folderId;rek.link=s.link;rek.utworzono=Date.parse(s.utworzono)||rek.utworzono;rek.wygasa=Date.parse(s.wygasa)||rek.wygasa;
        if(s.oryginal){rek.oryginalId=s.oryginal.id;rek.oryginalWygasa=Date.parse(s.oryginal.wygasa);}
        return zapisz('por',rek).then(function(){
          if(rek.oryginalId)return;
          return wyslijPlik(ory,{rola:'oryginal',comparison_id:rek.comparison_id,asset_sha256:rek.source_sha256,nazwa:rek.nazwa},'0 – oryginał – '+rek.nazwa).then(function(r2){
            if(r2&&r2.oryginal){rek.oryginalId=r2.oryginal.id;rek.oryginalWygasa=rek.wygasa;return zapisz('por',rek);}
          });
        });
      });
    }).then(function(){
      return zapisz('ory',{comparison_id:rek.comparison_id,blob:ory,wygasa:rek.wygasa,name:rek.nazwa,data:rek.data});
    }).then(function(){
      if(o.wynikGemini)return dodajWynik(rek.comparison_id,'gemini',o.wynikGemini,o.nazwaWyniku);
    }).then(function(){powiadom();planuj();return rek.comparison_id;});
  }
  /* wynik (z Odbitek albo z przycisku „Dodaj wynik”): ten sam plik od tego samego dostawcy = duplikat */
  function dodajWynik(cid,provider,blob,nazwa){
    if(!DOST[provider])return Promise.reject(new Error('nieznany dostawca'));
    var mime=mimeOk(blob.type||(/\.png$/i.test(nazwa||'')?'image/png':/\.webp$/i.test(nazwa||'')?'image/webp':/\.jpe?g$/i.test(nazwa||'')?'image/jpeg':''));
    if(!mime)return Promise.reject(new Error('wynik musi być obrazem PNG, JPEG albo WebP'));
    if(blob.type!==mime)blob=new Blob([blob],{type:mime});
    var p,h,d,istn;
    return wez('por',cid).then(function(x){p=x;if(!p)throw new Error('nie ma takiego porównania');return shaBlob(blob);})
      .then(function(x){h=x;if(h===p.source_sha256)throw new Error('to jest sam oryginał, a nie wynik obróbki');return wymiary(blob);})
      .then(function(x){d=x;return wszystkie('war');})
      .then(function(l){
        istn=l.filter(function(w){return w.comparison_id===cid&&w.provider===provider&&w.asset_sha256===h&&!wygasl(w);})[0];
        if(istn)return {duplikat:true,variant_id:istn.variant_id};
        var t=teraz(),vid=provider+'-'+h.slice(0,16);
        var w={schema_version:1,comparison_id:cid,source_sha256:p.source_sha256,settings_hash:p.settings_hash,variant_id:vid,provider:provider,
          created_at:new Date(t).toISOString(),expires_at:new Date(t+DAY).toISOString(),asset_ref:'local:'+vid,asset_sha256:h,mime_type:mime,width:d.w,height:d.h,
          blob:blob,w_real:d.w,h_real:d.h,nazwa:nazwa||'',rozmiar:blob.size,dysk:false};
        var nz=bezpiecznaNazwa(p.nazwa).replace(/\.[A-Za-z0-9]{2,5}$/,'')+(p.format?' – '+p.format:'')+'.'+rozsz(mime);
        var gotowy=function(){return miniatura(blob).then(function(m){w.thumb=m;return zapisz('war',w);}).then(function(){powiadom();return {variant_id:vid};});};
        if(p.lokalne||!dysk()||st.dysk==='stary')return gotowy();
        postep[vid]=0;powiadom();
        return wyslijPlik(blob,{rola:'wynik',comparison_id:cid,provider:provider,asset_sha256:h,mime_type:mime,width:d.w,height:d.h,nazwa:nz},nz,function(x){postep[vid]=x;powiadom();})
          .then(function(r){
            delete postep[vid];
            var v=r&&r.wariant;if(!v)throw new Error((r&&r.error)||'Dysk nie potwierdził zapisu');
            ['created_at','expires_at','asset_ref','variant_id'].forEach(function(k){w[k]=v[k];});w.dysk=true;w.nazwa=v.nazwa||nz;
            return gotowy();
          },function(e){delete postep[vid];powiadom();throw e;});
      });
  }
  /* --- Odbitki: ramka aplikacji i jej dodatek „Porównaj AI” --- */
  function odb(nieOtwieraj){
    var f=frames.druk;
    if(!f){if(nieOtwieraj)return Promise.resolve(null);f=ensureFrame('druk');}
    return new Promise(function(ok){var n=0;(function spr(){
      var api=null;try{api=f.contentWindow&&f.contentWindow.__ODB_POR;}catch(e){}
      if(api){st.odbitki={ok:true,powod:''};ok(api);return;}
      if(++n>80){st.odbitki={ok:false,powod:ODB.powod||'Odbitki nie odpowiedziały'};ok(null);return;}
      setTimeout(spr,250);})();});
  }
  function zrodlaOdbitek(){
    return odb(true).then(function(api){
      if(!api)return {otwarte:!!frames.druk,lista:[]};
      return {otwarte:true,lista:api.zrodla()};
    });
  }
  function zOdbitek(uid,key){
    return odb(false).then(function(api){
      if(!api)throw new Error(ODB.powod||'Odbitki nie są gotowe — otwórz je raz i spróbuj jeszcze raz');
      var z=api.zrodla().filter(function(s){return s.uid===uid;})[0];
      if(!z)throw new Error('tego zdjęcia nie ma już w Odbitkach');
      var r=z.wyniki.filter(function(x){return x.key===key;})[0]||z.wyniki[0];
      if(!r)throw new Error('to zdjęcie nie ma jeszcze wyniku Gemini');
      return noweZDanych({oryginal:dataUrlBlob(z.zrodloDataUrl),settings:r.settings,nazwa:z.name,format:r.formatTxt,data:z.data,
        zrodlo:{app:'druk',uid:z.uid,key:r.key},wynikGemini:dataUrlBlob(r.dataUrl),nazwaWyniku:z.name});
    });
  }
  /* inne zdjęcie (spoza Odbitek): oryginał + polecenie; wyniki dodajesz przyciskami */
  function noweWlasne(o){
    var pol=String(o.polecenie||'').trim();
    if(!o.plik)return Promise.reject(new Error('wybierz oryginał'));
    if(pol.length<5)return Promise.reject(new Error('wpisz polecenie (wymagania obróbki)'));
    return noweZDanych({oryginal:o.plik,settings:{schemat:'wlasne-1',polecenie:pol},nazwa:o.plik.name||'zdjęcie',format:String(o.format||'').slice(0,30),zrodlo:null,data:''});
  }
  /* --- wybór: trwała kopia → sprawdzenie → projekt Odbitek → kopia na Dysku --- */
  function wybierz(cid,vid,krok){
    krok=krok||function(){};
    var p,w,blob,h,rek;
    return Promise.all([wez('por',cid),wez('war',vid)]).then(function(x){
      p=x[0];w=x[1];if(!p||!w)throw new Error('nie ma tego wyniku');
      if(wygasl(w))throw new Error('ta kopia już wygasła — wybrać można tylko wynik, który jeszcze jest');
      krok('Biorę pełny plik…');return plik(vid);
    }).then(function(b){blob=b;krok('Sprawdzam sumę SHA-256…');return shaBlob(b);})
    .then(function(x){
      h=x;if(h!==w.asset_sha256)throw new Error('plik nie zgadza się z rekordem (SHA-256) — nic nie zachowano');
      var nazwa=bezpiecznaNazwa(p.nazwa).replace(/\.[A-Za-z0-9]{2,5}$/,'')+(p.format?' – '+p.format:'')+' – '+DOST[w.provider]+'.'+rozsz(w.mime_type);
      rek={id:'wyb-'+cid+'-'+w.provider+'-'+h.slice(0,12),comparison_id:cid,variant_id:vid,provider:w.provider,asset_sha256:h,mime:w.mime_type,w:w.w_real||w.width,h:w.h_real||w.height,
        blob:blob,nazwa:nazwa,at:Date.now(),zrodlo:p.zrodlo,format:p.format,settings:p.settings,data:p.data||'',zdjecie:p.nazwa,odbitki:null,dysk:null};
      krok('Zapisuję kopię w Pracowni…');
      return zapisz('wyb',rek).then(function(){return wez('wyb',rek.id);});
    }).then(function(z){
      if(!z||!z.blob)throw new Error('zapis w pamięci Pracowni się nie udał — nic nie zachowano');
      return shaBlob(z.blob).then(function(x){if(x!==h){return usunR('wyb',rek.id).then(function(){throw new Error('kopia w pamięci Pracowni ma inną sumę SHA-256 — nic nie zachowano');});}});
    }).then(function(){krok('Wstawiam do projektu Odbitek…');return doOdbitek(p,rek);})
    .then(function(o){
      rek.odbitki=o;
      if(o.ok){p.wybor={provider:w.provider,variant_id:vid,keptId:rek.id,at:Date.now()};if(o.uid&&p.zrodlo)p.zrodlo.uid=o.uid;else if(o.uid)p.zrodlo={app:'druk',uid:o.uid,key:o.key};}
      return Promise.all([zapisz('wyb',rek),zapisz('por',p)]);
    }).then(function(){
      if(!dysk()||st.dysk!=='ok')return;
      krok('Kopia na Dysku Google…');
      var naDysku=/^drive:/.test(w.asset_ref||'')&&!wygasl(w);
      return (naDysku?wyslij('por_zachowaj',{id:w.asset_ref.slice(6),nazwa:rek.nazwa}):Promise.resolve(null)).then(function(r){
        if(r&&r.ok)return r;
        return wyslijPlik(rek.blob,{rola:'wybrany',comparison_id:cid,provider:w.provider,asset_sha256:h,mime_type:w.mime_type,nazwa:rek.nazwa},rek.nazwa);
      }).then(function(r){rek.dysk=r&&r.ok&&r.wybrany&&r.wybrany.sha256===h?{ok:true,id:r.wybrany.id,link:r.wybrany.link,folder:r.wybrany.folder}:{ok:false,blad:(r&&r.error)||'Dysk nie potwierdził kopii'};},
        function(e){rek.dysk={ok:false,blad:e.message};}).then(function(){return zapisz('wyb',rek);});
    }).then(function(){powiadom();planuj();return {ok:!!(rek.odbitki&&rek.odbitki.ok),rek:pokazWyb(rek)};});
  }
  function doOdbitek(p,rek){
    var key=(p.zrodlo&&p.zrodlo.key)||kluczZUstawien(p.settings);
    if(!key)return Promise.resolve({ok:false,powod:'to porównanie nie pochodzi z Odbitek — użyj wybranego obrazu w aplikacji przez „Wgraj zdjęcie” → „Wybrane z Porównaj AI”'});
    return odb(false).then(function(api){
      if(!api)return {ok:false,powod:ODB.powod||'Odbitki nie są gotowe'};
      return blobDataUrl(rek.blob).then(function(du){
        var o={key:key,dataUrl:du,provider:rek.provider,cid:rek.comparison_id,sha:rek.asset_sha256,keptId:rek.id,nazwa:p.nazwa,data:rek.data};
        var uid=p.zrodlo&&p.zrodlo.uid;
        var praca=uid&&api.jest(uid)?api.ustaw(uid,o):oryginal(p.comparison_id).then(function(ob){return ob?blobDataUrl(ob):null;}).then(function(ou){o.oryginalDataUrl=ou;return api.dodaj(o);});
        return praca.then(function(r){
          if(!r||!r.ok)return {ok:false,powod:(r&&r.powod)||'Odbitki nie przyjęły obrazu'};
          if(api.wynik(r.uid,key)!==du)return {ok:false,powod:'Odbitki zapisały inny obraz niż wybrany — przerwane'};
          return {ok:true,uid:r.uid,key:key,at:Date.now()};
        });
      });
    }).catch(function(e){return {ok:false,powod:e.message};});
  }
  function kluczZUstawien(s){var f=s&&s.format_cm;return f&&f.szer&&f.wys?Math.min(f.szer,f.wys)+'x'+Math.max(f.szer,f.wys):'';}
  function pokazWyb(k){return {id:k.id,comparison_id:k.comparison_id,provider:k.provider,nazwa:k.nazwa,zdjecie:k.zdjecie,format:k.format,w:k.w,h:k.h,mime:k.mime,rozmiar:k.blob?k.blob.size:0,at:k.at,odbitki:k.odbitki,dysk:k.dysk,asset_sha256:k.asset_sha256,blob:k.blob};}
  function wybrane(){return wszystkie('wyb').then(function(l){return l.map(pokazWyb).sort(function(a,b){return b.at-a.at;});});}
  function usunWybrany(id){return usunR('wyb',id).then(powiadom);}
  function ponowOdbitki(id){
    return wez('wyb',id).then(function(k){if(!k)throw new Error('nie ma tego obrazu');
      return wez('por',k.comparison_id).then(function(p){
        p=p||{comparison_id:k.comparison_id,nazwa:k.zdjecie,format:k.format,settings:k.settings,zrodlo:k.zrodlo,data:k.data};
        return doOdbitek(p,k).then(function(o){k.odbitki=o;return zapisz('wyb',k).then(function(){powiadom();return o;});});
      });});
  }
  function usun(cid){
    var p;
    return wez('por',cid).then(function(x){p=x;
      return Promise.all([usunR('por',cid),usunR('ory',cid),wszystkie('war').then(function(l){return Promise.all(l.filter(function(w){return w.comparison_id===cid;}).map(function(w){return usunR('war',w.variant_id);}));})]);
    }).then(function(){if(p&&p.dysk&&dysk())return wyslij('por_usun',{comparison_id:cid}).catch(function(){});}).then(powiadom);
  }
  /* zlecenie dla ChatGPT (to samo, co w pliku w folderze) */
  function zlecenie(cid){
    return wez('por',cid).then(function(p){
      if(!p)throw new Error('nie ma takiego porównania');
      var s=p.settings||{},pol=typeof s.polecenie==='string'?s.polecenie:JSON.stringify(s,null,2);
      return {polecenie:pol,nazwa:p.nazwa,format:p.format,link:p.link||'',folder:'Pracownia Fotoksiążki › Porównaj AI'+(p.folderId?' › '+kiedyFolder(p.utworzono)+' – '+bezpiecznaNazwa(p.nazwa).slice(0,60)+(p.format?' – '+p.format:''):''),
        wygasa:p.wygasa,dysk:!!p.dysk,
        karta:{schema_version:1,typ:'zlecenie',comparison_id:p.comparison_id,source_sha256:p.source_sha256,settings_hash:p.settings_hash,settings:p.settings,created_at:new Date(p.utworzono).toISOString(),expires_at:new Date(p.wygasa).toISOString()}};
    });
  }
  function kiedyFolder(t){var d=new Date(t),q=function(x){return (x<10?'0':'')+x;};return q(d.getDate())+'.'+q(d.getMonth()+1)+'.'+d.getFullYear()+' '+q(d.getHours())+'.'+q(d.getMinutes());}
  /* rekord comparison-v1 (dokładnie 13 pól) — np. do pobrania dla aplikacji ChatGPT */
  function rekord(vid){return wez('war',vid).then(function(w){if(!w)return null;var o={};
    ['schema_version','comparison_id','source_sha256','settings_hash','variant_id','provider','created_at','expires_at','asset_ref','asset_sha256','mime_type','width','height'].forEach(function(k){o[k]=w[k];});return o;});}
  /* import pliku comparison-v1 (.json) razem z obrazem: rekord musi pasować do istniejącego porównania i do pliku */
  function importuj(json,blob){
    var r;try{r=typeof json==='string'?JSON.parse(json):json;}catch(e){return Promise.reject(new Error('to nie jest plik JSON'));}
    if(!r||r.schema_version!==1||!/^cmp-[0-9a-f]{24}$/.test(r.comparison_id||'')||!DOST[r.provider])return Promise.reject(new Error('to nie jest rekord comparison-v1'));
    return Promise.all([wez('por',r.comparison_id),shaBlob(blob)]).then(function(x){
      var p=x[0];
      if(!p)throw new Error('nie ma porównania '+r.comparison_id+' (inne zdjęcie albo inne wymagania — nie łączę)');
      if(r.source_sha256!==p.source_sha256||r.settings_hash!==p.settings_hash)throw new Error('rekord dotyczy innego zdjęcia albo innych wymagań — nie łączę');
      if(x[1]!==r.asset_sha256)throw new Error('obraz nie zgadza się z rekordem (asset_sha256)');
      return dodajWynik(r.comparison_id,r.provider,blob,'');
    });
  }
  /* czy plik wgrany w aplikacji jest wybranym obrazem z Porównaj AI (po sumie SHA-256) — dla Odbitek */
  function znak(file){
    return shaBlob(file).then(function(h){return wszystkie('wyb').then(function(l){
      var k=l.filter(function(x){return x.asset_sha256===h;})[0];if(!k)return null;
      return {provider:k.provider,cid:k.comparison_id,sha:h,key:(k.zrodlo&&k.zrodlo.key)||kluczZUstawien(k.settings),keptId:k.id,data:k.data||''};
    });});
  }
  function sub(f){subs.push(f);return function(){var i=subs.indexOf(f);if(i>=0)subs.splice(i,1);};}
  /* --- „Wgrywam raz — trafia do obu” (od wersji 96): każde NOWE zdjęcie z wynikiem Gemini w Odbitkach samo trafia
     też do ChatGPT (porównanie na Dysku, jak po dotknięciu „⇆ Porównaj z ChatGPT”). Po jednym zdjęciu naraz, bez
     dubli; zdjęcia, które były w Odbitkach przed włączeniem, nie są wysyłane wstecz. Wyłącza się w „Porównaj AI”. --- */
  var GPT_LINK='https://chatgpt.com/g/g-p-6b2db036cfcc81918a01197ab460ad2b-pracownia-chatgpt/project?q='+encodeURIComponent('Zrób zlecenia');   /* projekt ChatGPT z wpisanym poleceniem — Ty naciskasz Wyślij */
  var AUTO_K='pracownia.porAuto',AUTO_W='pracownia.porAuto.wyslane',AUTO_OD='pracownia.porAuto.od',autoBiegnie=false,autoBledy={};
  function autoWl(){try{return localStorage.getItem(AUTO_K)!=='0';}catch(e){return true;}}
  function autoOd(){try{var v=Number(localStorage.getItem(AUTO_OD))||0;if(!v){v=teraz();localStorage.setItem(AUTO_OD,String(v));}return v;}catch(e){return 0;}}
  function autoWyslane(){try{return JSON.parse(localStorage.getItem(AUTO_W)||'{}')||{};}catch(e){return {};}}
  function autoZapisz(w){var t=teraz(),o={};Object.keys(w).forEach(function(k){if(t-w[k]<72*3600000)o[k]=w[k];});try{localStorage.setItem(AUTO_W,JSON.stringify(o));}catch(e){}}
  function ustawAuto(wl){
    try{localStorage.setItem(AUTO_K,wl?'1':'0');if(wl)localStorage.setItem(AUTO_OD,String(teraz()));}catch(e){}   // bez wysyłania wstecz
    if(wl)setTimeout(autoKrok,300);
    powiadom();return wl;
  }
  /* wysyła tylko zdjęcia wgrane do Odbitek w tej sesji, po włączeniu, nie starsze niż 48 h */
  function autoKrok(){
    if(autoBiegnie||!autoWl()||!dysk()||st.dysk!=='ok'||!frames.druk)return;
    autoBiegnie=true;
    var w=autoWyslane(),od=autoOd(),t=teraz();
    zrodlaOdbitek().then(function(r){
      var cel=null;
      r.lista.some(function(z){
        if(!z.nowe||z.nowe<od||t-z.nowe>48*3600000)return false;
        return z.wyniki.some(function(x){var k=z.uid+':'+x.key;if(w[k]||(autoBledy[k]||0)>=3)return false;cel={z:z,x:x,k:k};return true;});
      });
      if(!cel)return null;
      w[cel.k]=teraz();autoZapisz(w);
      return zOdbitek(cel.z.uid,cel.x.key).then(function(cid){st.auto={ostatnie:cel.z.name,kiedy:teraz(),cid:cid};powiadom();return true;},
        function(e){delete w[cel.k];autoZapisz(w);autoBledy[cel.k]=(autoBledy[cel.k]||0)+1;st.auto={blad:e.message,kiedy:teraz()};powiadom();return null;});
    }).then(function(dalej){autoBiegnie=false;if(dalej)setTimeout(autoKrok,500);},function(){autoBiegnie=false;});
  }
  function start(){
    sprzataj().then(function(){if(dysk())odswiez();else{st.dysk='brak';powiadom();}});
    setInterval(sprzataj,60000);
    autoOd();setInterval(autoKrok,5000);
    document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'&&Date.now()-ostatnio>20000)odswiez();});
  }
  return {stan:opisStanu,lista:lista,sub:sub,odswiez:odswiez,planuj:planuj,zOdbitek:zOdbitek,zrodlaOdbitek:zrodlaOdbitek,noweWlasne:noweWlasne,dodajWynik:dodajWynik,
    plik:plik,oryginal:oryginal,wybierz:wybierz,wybrane:wybrane,usunWybrany:usunWybrany,ponowOdbitki:ponowOdbitki,usun:usun,zlecenie:zlecenie,rekord:rekord,importuj:importuj,
    znak:znak,start:start,sprzataj:sprzataj,kanon:kanon,gptLink:GPT_LINK,auto:autoWl,ustawAuto:ustawAuto,autoKrok:autoKrok,shaBlob:shaBlob,sha256js:sha256js,DOST:DOST,LITERA:LITERA,odb:odb,teraz:teraz,
    otworz:function(cid){POR.doOtwarcia=cid;go('porownaj');powiadom();}};
})();

/* ---------- Odbitki: dodatek „Porównaj AI” wstawiany przy otwarciu ----------
   Pracownia wstawia go do kodu Odbitek w chwili otwarcia (kod Odbitek w pliku zostaje bez zmian). Dzięki temu nowa wersja
   Odbitek z innej rozmowy nie zgubi porównania. Każde miejsce wstawienia musi wystąpić w kodzie Odbitek dokładnie raz —
   jeśli któregoś brakuje (Odbitki bardzo się zmieniły), dodatek się NIE wstawia, Odbitki działają jak dotąd, a zakładka
   „Porównaj AI” pokazuje, że wybór nie trafi sam do Odbitek.
   Co robi: (1) zdjęcie z wybranym wynikiem z Porównaj AI nie idzie już samo do Gemini — w formacie z porównania jego wynikiem
   jest wybrany obraz, w innym formacie — cały wybrany obraz z białą ramką (bez AI); „Generuj AI ponownie” działa po drugim
   dotknięciu; bez automatycznego doostrzania przy eksporcie; (2) przycisk „⇆ Porównaj z ChatGPT” przy wyniku Gemini;
   (3) okno window.__ODB_POR dla Pracowni. */
var ODB={ok:null,powod:'',
  /* [kotwica, wstawka, sposób: 'po' = za kotwicą, 'zamien' = zamiast kotwicy] */
  WSTAWKI:[
    ["  function generatePhotoInBackground(sp){\n    var target = targetCmForSize(sp.w, sp.h);\n    if (!sp.dataUrl || !target) return Promise.resolve();\n",
     "    if (sp.porownaj && window.__ODB_POR) return window.__ODB_POR.bezAi(sp, target);   // [Pracownia · Porównaj AI]\n",'po'],
    ["      sp.autoGenTried = true;\n    }\n    performGeneration();\n  }",
     "      sp.autoGenTried = true;\n      if (sp.porownaj && window.__ODB_POR){ window.__ODB_POR.bezAiAktywne(sp); return; }   // [Pracownia · Porównaj AI]\n    }\n    performGeneration();\n  }",'zamien'],
    ["    var target = orientedTargetCm(sp.w, sp.h, fmt.short, fmt.long), srcVer = sp.srcVer || 0;\n",
     "    if (sp.porownaj && window.__ODB_POR) return window.__ODB_POR.innyFormat(sp, target, key);   // [Pracownia · Porównaj AI]\n",'po'],
    ["    state.sourcePhotos.push(entry);\n    return readImageFile(file).then(function(res){\n",
     "    state.sourcePhotos.push(entry);\n    if (window.__ODB_POR) window.__ODB_POR.nowe(entry);   // [Pracownia · Porównaj AI]\n    return readImageFile(file).then(function(res){\n",'zamien'],
    ["          entry.exifDate = extractExifDateFromArrayBuffer(buf);\n",
     "          entry.exifDate = extractExifDateFromArrayBuffer(buf) || entry.exifDate || null;   // [Pracownia · Porównaj AI] data oryginału zostaje\n",'zamien'],
    ["      return entry;\n    }).catch(function(err){\n      var idx = state.sourcePhotos.indexOf(entry);\n",
     "      return window.__ODB_POR ? window.__ODB_POR.znak(entry, file).then(function(){ return entry; }, function(){ return entry; }) : entry;   // [Pracownia · Porównaj AI]\n    }).catch(function(err){\n      var idx = state.sourcePhotos.indexOf(entry);\n",'zamien'],
    ["      showResultBanner(!!sp.noAi);\n      $('regenerateRow').hidden = false;\n",
     "      if (window.__ODB_POR) window.__ODB_POR.baner(sp);   // [Pracownia · Porównaj AI]\n",'po'],
    ["    if (sp.status === 'ready') return sp.noAi ?",
     "    if (sp.status === 'ready' && sp.porownaj && sp.porownaj.provider) return {cls: sp.noAi ? 'badge-frame' : 'badge-ready', text:'⇆', title:'Wybrany w Porównaj AI: ' + (sp.porownaj.nazwa || '') + ' — bez ponownego AI'};   // [Pracownia · Porównaj AI]\n    if (sp.status === 'ready') return sp.noAi ?",'zamien'],
    ["    if (qScale < 0.98){ applyMildSharpen(ctx, pxW, pxH, 0.18); }\n",
     "    var porSp = state.editingQueueIndex === null ? activeSource() : sourceByUid((state.photos[state.editingQueueIndex] || {}).srcUid);   // [Pracownia · Porównaj AI]\n    if (qScale < 0.98 && !(porSp && porSp.porownaj)){ applyMildSharpen(ctx, pxW, pxH, 0.18); }   // wybrany obraz z Porównaj AI: bez doostrzania\n",'zamien'],
    ["  loadMemory();\n  loadQueueFromStorage();\n",null,'po']
  ],
  patch:function(html){
    var out=html,brak=[];
    ODB.WSTAWKI.forEach(function(w,i){
      var n=out.split(w[0]).length-1;
      if(n!==1){brak.push((i+1)+(n?' (×'+n+')':''));return;}
      var wst=w[1]===null?'  ('+odbPorDodatek.toString()+')();\n':w[1];
      out=out.replace(w[0],function(){return w[2]==='po'?w[0]+wst:wst;});
    });
    if(brak.length){ODB.ok=false;ODB.powod='ta wersja Odbitek nie pasuje do dodatku Porównaj AI (miejsca: '+brak.join(', ')+') — porównanie działa, ale wybór nie trafi sam do Odbitek';return html;}
    ODB.ok=true;ODB.powod='';return out;
  }
};
/* Ten kod NIE działa w Pracowni — jego tekst trafia do środka Odbitek (ma dostęp do ich funkcji: state, setSourceResult, …). */
function odbPorDodatek(){
  var H=null;try{H=window.parent&&window.parent.__PRACOWNIA;}catch(e){}
  if(!H||!H.por)return;
  var NAZWY={gemini:'Gemini',chatgpt:'ChatGPT'},nastepny=null;
  function klucz(t){return formatCacheKey(t.w,t.h);}
  function formatTxt(t){var a=round1(Math.min(t.w,t.h)),b=round1(Math.max(t.w,t.h));return String(a).replace('.',',')+'×'+String(b).replace('.',',')+' cm'+(t.w===t.h?'':t.h>t.w?' (pionowo)':' (poziomo)');}
  function aktywne(sp){return state.sourcePhotos[state.activeSourceIndex]===sp&&state.editingQueueIndex===null;}
  function pokaz(sp){renderSourceGallery();if(aktywne(sp))showStoredResult(sp);przycisk();}
  function znacznik(o){return {provider:o.provider,nazwa:NAZWY[o.provider]||o.provider,cid:o.cid,sha:o.sha,key:o.key,keptId:o.keptId||''};}
  function isoNaExif(s){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');return m?{year:+m[1],month:+m[2],day:+m[3]}:null;}
  function obrazGotowy(sp){return new Promise(function(ok){var n=0;(function spr(){if(sp.img||++n>200)ok();else setTimeout(spr,50);})();});}
  function ustawNa(sp,o){
    sp.porownaj=znacznik(o);sp.autoGenTried=true;
    if(o.data&&!sp.exifDate)sp.exifDate=isoNaExif(o.data);
    if(!sp.formatResults)sp.formatResults={};
    sp.formatResults[o.key]={dataUrl:o.dataUrl};
    return obrazGotowy(sp).then(function(){return readImageFile(dataUrlToFileAuto(o.dataUrl));}).then(function(res){
      var d=o.key.split('x').map(Number),target=orientedTargetCm(sp.w,sp.h,d[0],d[1]);
      var globalny=state.formatShort&&state.formatLong?formatCacheKey(state.formatShort,state.formatLong):'';
      if(!globalny||globalny===o.key||!sp.resultDataUrl||(sp.resultTarget&&klucz(sp.resultTarget)===o.key))setSourceResult(sp,target,o.dataUrl,res,false);
      else sp.formatResults[o.key]={dataUrl:o.dataUrl,w:res.w,h:res.h};
      sp.status=sp.resultDataUrl?'ready':sp.status;
      pokaz(sp);
      return {ok:true,uid:sp.uid};
    });
  }
  var api={
    wersja:1,
    zrodla:function(){
      return state.sourcePhotos.filter(function(sp){return sp.dataUrl;}).map(function(sp){
        var wyn=[];
        Object.keys(sp.formatResults||{}).forEach(function(key){
          var r=sp.formatResults[key];if(!r||!r.dataUrl)return;
          var biez=sp.resultTarget&&klucz(sp.resultTarget)===key;
          if(r.noAi||(biez&&sp.noAi)||(sp.porownaj&&sp.porownaj.key!==key))return;   // bez AI = nie ma czego porównywać
          if(sp.porownaj&&sp.porownaj.key===key)return;                             // już wybrany w Porównaj AI
          var d=key.split('x').map(Number),t=orientedTargetCm(sp.w,sp.h,d[0],d[1]),px=targetPx(t);
          var pol=buildPrompt(sp.w/sp.h,t.w/t.h,px.w,px.h,t);
          wyn.push({key:key,dataUrl:r.dataUrl,formatTxt:formatTxt(t),
            settings:{schemat:'odbitki-pelny-kadr-1',format_cm:{szer:round1(t.w),wys:round1(t.h)},proporcje:ratioLabel(t.w,t.h),docelowo_px:{szer:px.w,wys:px.h},polecenie:pol}});
        });
        return {uid:sp.uid,name:sp.name,w:sp.w,h:sp.h,data:exifIso(sp),aktywne:activeSource()===sp,porownaj:sp.porownaj||null,zrodloDataUrl:sp.dataUrl,wyniki:wyn,nowe:sp.porNowe||0};
      });
    },
    jest:function(uid){return !!sourceByUid(uid);},
    wynik:function(uid,key){var sp=sourceByUid(uid);return sp&&sp.formatResults&&sp.formatResults[key]?sp.formatResults[key].dataUrl:null;},
    ustaw:function(uid,o){var sp=sourceByUid(uid);if(!sp)return Promise.resolve({ok:false,powod:'tego zdjęcia nie ma w Odbitkach'});exitEditMode();return ustawNa(sp,o);},
    dodaj:function(o){
      exitEditMode();
      var plik=dataUrlToFileAuto(o.oryginalDataUrl||o.dataUrl);
      try{plik=new File([plik],String(o.nazwa||'zdjecie').replace(/[\\\/:*?"<>|]+/g,'_'),{type:plik.type});}catch(e){}
      nastepny=znacznik(o);
      return loadAndAddSourcePhoto(plik).then(function(entry){
        if(!o.oryginalDataUrl&&entry.formatResults)entry.formatResults[o.key]={dataUrl:entry.dataUrl};
        return ustawNa(entry,o).then(function(r){setActiveSource(state.sourcePhotos.indexOf(entry));return r;});
      });
    },
    nowe:function(entry){entry.porNowe=Date.now();if(nastepny){entry.porownaj=nastepny;entry.autoGenTried=true;nastepny=null;}},
    /* plik wgrany zwyczajnie (np. „Wybrane z Porównaj AI” w okienku zdjęć) — rozpoznany po sumie SHA-256 */
    znak:function(entry,file){
      if(entry.porownaj||!H.por.znak)return Promise.resolve();
      return H.por.znak(file).then(function(m){
        if(!m||!m.key)return;
        entry.porownaj={provider:m.provider,nazwa:NAZWY[m.provider]||m.provider,cid:m.cid,sha:m.sha,key:m.key,keptId:m.keptId};entry.autoGenTried=true;
        if(!entry.formatResults)entry.formatResults={};
        entry.formatResults[m.key]={dataUrl:entry.dataUrl,w:entry.w,h:entry.h};
        if(m.data&&!entry.exifDate)entry.exifDate=isoNaExif(m.data);
      });
    },
    /* zamiast Gemini: wybrany obraz (ten format) albo cały wybrany obraz z białą ramką (inny format) — bez AI */
    bezAi:function(sp,target){
      var key=klucz(target),c=sp.formatResults&&sp.formatResults[key];sp.autoGenTried=true;sp.aiPaused=false;
      var praca=c&&c.dataUrl&&!c.noAi?readImageFile(dataUrlToFileAuto(c.dataUrl)).then(function(res){setSourceResult(sp,target,c.dataUrl,res,false);})
        :api.innyFormat(sp,target,key).then(function(r){if(!r.ok)return;return readImageFile(dataUrlToFileAuto(r.dataUrl)).then(function(res){setSourceResult(sp,target,r.dataUrl,res,true);});});
      return praca.then(function(){pokaz(sp);},function(e){sp.status='error';sp.errorMsg=e.message;renderSourceGallery();});
    },
    bezAiAktywne:function(sp){var t=activeTargetCm()||currentTargetCm();if(t)api.bezAi(sp,t);},
    innyFormat:function(sp,target,key){
      var wyb=sp.porownaj&&sp.formatResults&&sp.formatResults[sp.porownaj.key];
      var zrodlo=wyb&&wyb.dataUrl?wyb.dataUrl:sp.dataUrl;
      return new Promise(function(ok){var im=new Image();im.onload=function(){
        var url=whiteFrameDataUrl(im,target);if(!sp.formatResults)sp.formatResults={};sp.formatResults[key]={dataUrl:url,noAi:true};ok({ok:true,dataUrl:url});};
        im.onerror=function(){ok({ok:false,error:'nie udało się odczytać wybranego obrazu'});};im.src=zrodlo;});
    },
    baner:function(sp){
      przycisk();
      if(!sp||!sp.porownaj)return;
      var b=$('resultReadyBanner'),k=sp.resultTarget?klucz(sp.resultTarget):'';
      b.textContent=k===sp.porownaj.key
        ?'⇆ Wybrany w „Porównaj AI”: wynik '+sp.porownaj.nazwa+' — wstawiony bez ponownego AI. Kadr dopasujesz, przeciągając zdjęcie.'
        :'⇆ Wybrany w „Porównaj AI” ('+sp.porownaj.nazwa+') dla innego formatu — tutaj cały obraz z białą ramką, bez AI.';
      b.hidden=false;
      var q=$('qualityMsg');
      if(q&&/doostrzony/.test(q.textContent))q.textContent=q.textContent.replace(/ — obraz zostanie delikatnie powiększony i automatycznie doostrzony przy eksporcie do PDF\./,' — obraz zostanie powiększony do druku przy eksporcie do PDF, bez doostrzania (to wybrany obraz z Porównaj AI).');
    }
  };
  window.__ODB_POR=api;
  /* przycisk „⇆ Porównaj z ChatGPT” przy wyniku */
  var row=$('regenerateRow'),btn=document.createElement('button'),hint=document.createElement('p'),gpt=document.createElement('a');
  gpt.className='btn btn-ghost btn-small';gpt.id='porGptLink';gpt.target='_blank';gpt.rel='noopener';gpt.style.marginRight='.5rem';gpt.style.textDecoration='none';
  gpt.href=(H.por&&H.por.gptLink)||'https://chatgpt.com/';gpt.textContent='Otwórz ChatGPT – zrób zlecenia';gpt.hidden=true;
  var cmd=document.createElement('p');cmd.className='regenerate-hint';cmd.id='porGptCmd';cmd.hidden=true;
  cmd.innerHTML='W ChatGPT, w projekcie „Pracownia – ChatGPT”, wpisz dokładnie: <b style="font-family:ui-monospace,Menlo,Consolas,monospace;color:var(--ink,#1c201b);background:#fff;border:1.5px dashed #48534c;border-radius:6px;padding:1px 7px;user-select:all;-webkit-user-select:all;white-space:nowrap">Zrób zlecenia</b> — format i resztę ChatGPT bierze sam z tego, co wybrałeś tutaj dla Gemini.';
  btn.type='button';btn.className='btn btn-ghost btn-small';btn.id='porownajBtn';btn.style.marginRight='.5rem';
  hint.className='regenerate-hint';hint.id='porownajHint';
  function tekstPodp(){return H.por&&H.por.auto&&H.por.auto()
    ?'Nowe zdjęcia same trafiają też do ChatGPT (folder „Porównaj AI” na Dysku). Żeby ChatGPT je zrobił, dotknij „Otwórz ChatGPT – zrób zlecenia” i tam naciśnij Wyślij — wynik pojawi się obok wyniku Gemini w „Porównaj AI”. Wyłączysz to w zakładce „Porównaj AI”.'
    :'„⇆ Porównaj z ChatGPT”: ten wynik i to samo polecenie trafią do jednego folderu na Dysku Google — ChatGPT zrobi swoją wersję, a Ty wybierzesz lepszą.';}
  hint.textContent=tekstPodp();
  if(row){row.insertBefore(btn,row.firstChild);row.insertBefore(gpt,btn.nextSibling);row.appendChild(hint);row.appendChild(cmd);}
  function przycisk(){
    var sp=activeSource(),moze=!!(sp&&state.editingQueueIndex===null&&sp.resultDataUrl&&sp.resultTarget);
    btn.hidden=!moze;hint.hidden=!moze||!!(sp&&sp.porownaj);hint.textContent=tekstPodp();
    gpt.hidden=!moze||!!(sp&&sp.porownaj)||!(H.por&&H.por.auto&&H.por.auto()&&H.por.stan&&H.por.stan().dysk==='ok');cmd.hidden=gpt.hidden;
    if(moze)btn.textContent=sp.porownaj?'⇆ Porównaj AI: wybrano '+sp.porownaj.nazwa:(sp.noAi?'⇆ Porównaj z ChatGPT (to zdjęcie jest bez AI)':'⇆ Porównaj z ChatGPT');
    btn.disabled=!!(sp&&sp.noAi&&!sp.porownaj);
  }
  btn.addEventListener('click',function(){
    var sp=activeSource();if(!sp||!sp.resultTarget)return;
    if(sp.porownaj){H.por.otworz(sp.porownaj.cid);return;}
    btn.disabled=true;btn.textContent='⇆ Przygotowuję porównanie…';
    H.por.zOdbitek(sp.uid,klucz(sp.resultTarget)).then(function(cid){btn.disabled=false;przycisk();H.por.otworz(cid);},
      function(e){btn.disabled=false;przycisk();announce('Porównanie się nie udało: '+e.message);var b=$('resultReadyBanner');b.textContent='⇆ Porównanie się nie udało: '+e.message;b.hidden=false;});
  });
  setInterval(przycisk,800);
  /* „Generuj AI ponownie” / „Generuj automatycznie” przy zdjęciu wybranym w Porównaj AI: dopiero po drugim dotknięciu */
  ['regenerateBtn','autoGenBtn'].forEach(function(id){
    var b=$(id);if(!b||!b.parentNode)return;
    b.parentNode.addEventListener('click',function(e){
      if(e.target!==b&&!b.contains(e.target))return;
      var sp=state.editingQueueIndex===null?activeSource():null;
      if(!sp||!sp.porownaj)return;
      if(b._porSure&&Date.now()-b._porSure<5000){b._porSure=0;delete sp.porownaj;return;}
      e.stopPropagation();e.preventDefault();b._porSure=Date.now();
      var bylo=b.textContent;b.textContent='Na pewno? To zdjęcie wybrałeś w Porównaj AI — dotknij jeszcze raz, żeby Gemini zrobiło nowe';
      setTimeout(function(){if(b._porSure){b._porSure=0;b.textContent=bylo;}},5000);
    },true);
  });
  przycisk();
}
