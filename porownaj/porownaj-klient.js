/* Porównaj AI — klient wzorcowy formatu comparison-v1 (przeglądarka albo Node 18+).
   Dla kopii aplikacji w ChatGPT (albo innej), która chce sama oddać wynik do wspólnego folderu Pracowni.
   Nie zawiera kodu dostępu ani adresu skryptu — podaje je użytkownik w ustawieniach aplikacji.

   const k = PorownajKlient({ url: 'https://script.google.com/macros/s/…/exec', kod: '…' });
   const karta = JSON.parse(tekstZlecenia.slice(tekstZlecenia.lastIndexOf('{"schema_version"')));   // z „1 – zlecenie dla ChatGPT.txt”
   const rekord = await k.oddajWynik(karta, blobObrazu, 'chatgpt');                                 // wysyła i zwraca rekord comparison-v1
*/
(function (root) {
  'use strict';
  var DOST = { gemini: 1, chatgpt: 1 };
  var ZAKAZANE = /^(provider|dostawca|producent|model|model_?name|nazwa_?modelu|vendor|engine|silnik)$/i;

  function kanon(v) {
    if (v === null) return 'null';
    if (typeof v === 'string') return JSON.stringify(v.normalize('NFC'));
    if (typeof v === 'number') { if (!isFinite(v)) throw new Error('liczba spoza zakresu'); return JSON.stringify(v); }
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (Array.isArray(v)) return '[' + v.map(kanon).join(',') + ']';
    var k = Object.keys(v).map(function (x) { return [x.normalize('NFC'), x]; }).sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
    return '{' + k.map(function (x) { return JSON.stringify(x[0]) + ':' + kanon(v[x[1]]); }).join(',') + '}';
  }
  function sprawdzWymagania(v) {
    if (v && typeof v === 'object') Object.keys(v).forEach(function (k) {
      if (ZAKAZANE.test(k)) throw new Error('wymagania nie mogą zawierać pola „' + k + '”');
      sprawdzWymagania(v[k]);
    });
  }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function sha256(dane) {   // dane: ArrayBuffer, Uint8Array albo napis (UTF-8)
    var b = typeof dane === 'string' ? new TextEncoder().encode(dane) : dane;
    return crypto.subtle.digest('SHA-256', b).then(hex);
  }
  function settingsHash(settings) { sprawdzWymagania(settings); return sha256(kanon(settings)); }
  function comparisonId(sourceSha, setHash) { return sha256(sourceSha + ':' + setHash).then(function (h) { return 'cmp-' + h.slice(0, 24); }); }
  /* nowe porównanie od zera (gdy nie ma karty zlecenia): oryginał (bajty) + wymagania */
  function nowaKarta(oryginalBuf, settings) {
    var src;
    return sha256(oryginalBuf).then(function (s) { src = s; return settingsHash(settings); }).then(function (sh) {
      return comparisonId(src, sh).then(function (cid) { return { schema_version: 1, typ: 'zlecenie', comparison_id: cid, source_sha256: src, settings_hash: sh, settings: settings }; });
    });
  }
  function wymiary(blob) {
    if (typeof createImageBitmap === 'function') return createImageBitmap(blob).then(function (b) { var o = { w: b.width, h: b.height }; if (b.close) b.close(); return o; });
    return Promise.reject(new Error('podaj width i height ręcznie'));
  }
  function b64(u8) { var s = '', n = 0x8000; for (var i = 0; i < u8.length; i += n) s += String.fromCharCode.apply(null, u8.subarray(i, i + n)); return btoa(s); }

  function PorownajKlient(o) {
    if (!o || !o.url || !o.kod) throw new Error('podaj adres skryptu i kod dostępu');
    function post(obj) {
      obj.kod = o.kod;
      return fetch(o.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(obj), redirect: 'follow' })
        .then(function (r) { return r.json(); });
    }
    function wyslij(buf, typ, nazwa, por) {
      var u8 = new Uint8Array(buf), CH = 5 * 1024 * 1024, od = 0, sesja = '';
      function czesc() {
        var kaw = u8.subarray(od, Math.min(u8.length, od + CH));
        return post({ akcja: 'czesc', sesja: sesja, od: od, rozmiar: u8.length, dane: b64(kaw), por: por }).then(function (r) {
          if (!r.ok) throw new Error(r.error || 'Dysk odrzucił część pliku');
          od += kaw.length; return r.gotowe ? r : czesc();
        });
      }
      return post({ akcja: 'start', nazwa: nazwa, typ: typ, rozmiar: u8.length, por: por }).then(function (s) {
        if (!s.ok) throw new Error(s.error || 'skrypt odmówił');
        if (s.duplikat) return s;
        sesja = s.sesja; return czesc();
      });
    }
    return {
      /* karta: z pliku zlecenia (albo nowaKarta); blob: obraz PNG/JPEG/WebP; provider: 'chatgpt' albo 'gemini' */
      oddajWynik: function (karta, blob, provider, nazwa) {
        if (!DOST[provider]) return Promise.reject(new Error('provider: gemini albo chatgpt'));
        if (!/^image\/(png|jpeg|webp)$/.test(blob.type)) return Promise.reject(new Error('wynik musi być PNG, JPEG albo WebP'));
        var buf, rek;
        return blob.arrayBuffer().then(function (b) { buf = b; return Promise.all([sha256(b), wymiary(blob)]); }).then(function (x) {
          rek = { rola: 'wynik', comparison_id: karta.comparison_id, provider: provider, asset_sha256: x[0], mime_type: blob.type, width: x[1].w, height: x[1].h, nazwa: nazwa || 'wynik' };
          /* porównanie musi istnieć: por_nowe z tymi samymi danymi zwraca istniejące (albo tworzy nowe) */
          return post({ akcja: 'por_nowe', porownanie: { source_sha256: karta.source_sha256, settings: karta.settings, settings_hash: karta.settings_hash, comparison_id: karta.comparison_id, nazwa: karta.nazwa || 'zdjęcie', format: karta.format || '' } });
        }).then(function (r) {
          if (!r.ok) throw new Error(r.error || 'skrypt nie przyjął porównania');
          return wyslij(buf, blob.type, rek.nazwa, rek);
        }).then(function (r) {
          if (!r.ok || !r.wariant) throw new Error((r && r.error) || 'brak potwierdzenia');
          var w = r.wariant, out = {};
          ['schema_version', 'comparison_id', 'source_sha256', 'settings_hash', 'variant_id', 'provider', 'created_at', 'expires_at', 'asset_ref', 'asset_sha256', 'mime_type', 'width', 'height'].forEach(function (k) { out[k] = w[k]; });
          return out;
        });
      },
      lista: function () { return post({ akcja: 'por_lista' }); },
      pobierz: function (id) {
        var czesci = [], od = 0;
        function krok() {
          return post({ akcja: 'por_pobierz', id: id, od: od, ile: 6 * 1024 * 1024 }).then(function (r) {
            if (!r.ok) throw new Error(r.error);
            var bin = atob(r.dane || ''), a = new Uint8Array(bin.length);
            for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
            czesci.push(a); od += a.length;
            return od < r.rozmiar && a.length ? krok() : new Blob(czesci, { type: r.typ });
          });
        }
        return krok();
      }
    };
  }
  PorownajKlient.kanon = kanon; PorownajKlient.sha256 = sha256; PorownajKlient.settingsHash = settingsHash;
  PorownajKlient.comparisonId = comparisonId; PorownajKlient.nowaKarta = nowaKarta;
  if (typeof module === 'object' && module.exports) module.exports = PorownajKlient; else root.PorownajKlient = PorownajKlient;
})(typeof self !== 'undefined' ? self : this);
