/**
 * Pracownia Fotoksiążki — zapis gotowych plików na Twój Dysk Google, wybór zdjęć ze Zdjęć Google,
 * link na 7 dni, wspólny folder „Porównaj AI” i aktualizacje bez komputera (wersja 7 skryptu).
 * Działa na Twoim koncie Google, bez opłat.
 * Każda aplikacja zapisuje do swojego podfolderu (Ramki, Okładka, Odbitki, Generator obrazów…).
 *
 * Wersja 7 = wersja 6 + „Porównaj AI”: ta sama odbitka z Gemini i z ChatGPT w jednym folderze na Dysku
 * („Pracownia Fotoksiążki/Porównaj AI/…”). Kopie do porównania skrypt sam usuwa na stałe 24 godziny po ich
 * utworzeniu (także przy zamkniętej Pracowni), a wybrany wynik kopiuje do „Pracownia Fotoksiążki/Odbitki/
 * Wybrane z Porównaj AI” — ta kopia zostaje. Bez nowych zgód Google: zainstaluje się sama.
 * Wersja 6 = wersja 5 + link ważny 7 dni (zamiast 24 godzin) i mniej zapytań do Dysku przy sprzątaniu.
 * Wersja 5 = wersja 4 + aktualizuje się sama: raz dziennie sprawdza na GitHubie (karolmla/pracownia-kod, folder
 * „skrypt”), czy jest nowsza wersja, i sama ją instaluje (adres skryptu się nie zmienia, dostajesz wiadomość).
 * Twój kod dostępu i adres e-mail są tylko tutaj — na GitHubie w ich miejscu są znaczniki.
 * Wersja, która potrzebowałaby nowych zgód Google, nie zainstaluje się sama — dostaniesz wiadomość.
 *
 * INSTALACJA WERSJI 5 (ostatni raz przy komputerze; ok. 7 minut): 0_INSTRUKCJA, rozdział „Skrypt Google w wersji 5”.
 */

var NAZWA_FOLDERU = 'Pracownia Fotoksiążki';
var KOD_DOSTEPU = '__KOD_DOSTEPU__';   // ten sam kod jest w starterze (var DYSK=…); możesz go zmienić
var WERSJA_SKRYPTU = 9;
var MAKS_ROZMIAR = 2 * 1024 * 1024 * 1024;   // największy plik: 2 GB
var ADRES_SESJI = /^https:\/\/([a-z0-9-]+\.)*googleapis\.com\/upload\/drive\/v3\/files\?/;   // tylko wysyłka na Dysk Google
var NAZWA_PODFOLDERU = /^[A-Za-z0-9ĄĆĘŁŃÓŚŹŻąćęłńóśźż ._-]{1,40}$/;

/* Aktualizacje bez komputera */
var AKTUALIZUJ_SAM = true;   // false = skrypt nie aktualizuje się sam
var AKTUALIZACJE = 'https://raw.githubusercontent.com/karolmla/pracownia-kod/main/skrypt/';

/* Link na 7 dni (nazwy z „24” zostały z wersji 4 — znaczniki plików się nie zmieniają) */
var FOLDER_24H = 'Na 7 dni';    // podfolder w folderze „Pracownia Fotoksiążki”
var MAIL_24H = '__MAIL_24H__';    // tu przychodzą wiadomości; pusty = adres konta Google, na którym działa skrypt
var GODZINY_24H = 7 * 24;            // po tylu godzinach plik znika z Dysku (7 dni)
var CZAS_24H = '7 dni';              // to samo słowami, do wiadomości
var CO_ILE_MINUT_24H = 15;           // co ile minut skrypt sprawdza, czy coś trzeba usunąć (1, 5, 10, 15 albo 30)
var DRIVE_API = 'https://www.googleapis.com/drive/v3/files';

/* Zdjęcia Google (Google Photos Picker API) */
var ZDJECIA_API = 'https://photospicker.googleapis.com/v1/';
var CZESC_ZDJECIA = 6 * 1024 * 1024;   // zdjęcie wraca do Pracowni w częściach po 6 MB
var ZDJECIA_WPROST = /^image\/(jpeg|jpg|pjpeg|png|gif|webp|bmp)$/i;   // te formaty przeglądarka otworzy — idą jako oryginał
var PAMIEC_ZDJEC = 3600;   // sekundy: tyle Google trzyma ważne linki do wybranych zdjęć

/* Porównaj AI (od wersji 7) */
var DNI_KOSZ = 14;                  // pliki z Pracowni i z ChatGPT: po 14 dniach same idą do kosza Dysku (stamtąd do przywrócenia przez 30 dni)
var GODZINY_TYLKO_NAS = 48;         // ustawienie „Synology”: na Dysku plik czeka tylko tyle, ile serwer potrzebuje, żeby go pobrać
var FOLDER_NAS = 'Synology';        // „Pracownia Fotoksiążki/Synology/{Gemini,ChatGPT}/…” — ten folder pobiera serwer Synology (Cloud Sync)
var MIEJSCA = { dysk: 'Dysk Google', oba: 'Dysk Google i Synology', synology: 'Synology' };
var FOLDER_POR = 'Porównaj AI';                 // folder tymczasowy w „Pracownia Fotoksiążki”, w nim folder na każde porównanie
var FOLDER_POR_WYB = 'Wybrane z Porównaj AI';   // trwały folder w „Pracownia Fotoksiążki/Odbitki”
var GODZINY_POR = 24;                           // kopie do porównania znikają po tylu godzinach od utworzenia
var MAKS_POR = 45 * 1024 * 1024;                // największy plik w porównaniu: 45 MB (skrypt musi móc policzyć jego sumę SHA-256)
var DOSTAWCY_POR = { gemini: 'Gemini', chatgpt: 'ChatGPT' };
var POLA_POR = 'id,name,mimeType,size,createdTime,parents,properties,sha256Checksum,imageMediaMetadata(width,height),webViewLink';
var POLA_KAT = 'id,name,createdTime,properties,description,webViewLink';

function doGet() {
  return wynik({ ok: true, app: 'pracownia-dysk', wersja: WERSJA_SKRYPTU });
}

function doPost(e) {
  try {
    var z = JSON.parse(e.postData.contents);
    if (!KOD_DOSTEPU || /^__/.test(KOD_DOSTEPU)) return wynik({ ok: false, error: 'skrypt nie ma kodu dostępu (KOD_DOSTEPU)' });
    if (z.kod !== KOD_DOSTEPU) return wynik({ ok: false, error: 'zły kod dostępu' });
    if (z.akcja === 'test' || z.akcja === 'start' || z.akcja === 'por_lista') zapasowe24();
    if (z.akcja === 'test') {
      folder();
      try { folderyStale(); } catch (eS) { Logger.log('Foldery stałe: ' + eS.message); }
      var l24 = stan24();
      return wynik({ ok: true, folder: NAZWA_FOLDERU, wersja: WERSJA_SKRYPTU, podfoldery: true, zdjecia: true, link24: l24.ok, link24Blad: l24.ok ? '' : l24.error, porownaj: true,
                     miejsce: miejsceZapisu(), dniKosz: DNI_KOSZ, godzinyNas: GODZINY_TYLKO_NAS });
    }
    if (z.akcja === 'ustawienia') return wynik(ustawMiejsce(z));
    if (z.akcja === 'por_nowe') return wynik(porNowe(z));
    if (z.akcja === 'por_lista') return wynik(porLista(z));
    if (z.akcja === 'por_pobierz') return wynik(porPobierz(z));
    if (z.akcja === 'por_zachowaj') return wynik(porZachowaj(z));
    if (z.akcja === 'por_usun') return wynik(porUsun(z));
    if (z.akcja === 'start') return wynik(start(z));
    if (z.akcja === 'czesc') return wynik(czesc(z));
    if (z.akcja === 'stan') return wynik(stan(z));
    if (z.akcja === 'zdjecia_test') return wynik(zdjeciaTest());
    if (z.akcja === 'zdjecia_start') return wynik(zdjeciaStart(z));
    if (z.akcja === 'zdjecia_stan') return wynik(zdjeciaStan(z));
    if (z.akcja === 'zdjecia_lista') return wynik(zdjeciaLista(z));
    if (z.akcja === 'zdjecia_pobierz') return wynik(zdjeciaPobierz(z));
    if (z.akcja === 'zdjecia_koniec') return wynik(zdjeciaKoniec(z));
    return wynik({ ok: false, error: 'nieznana akcja' });
  } catch (err) {
    return wynik({ ok: false, error: String((err && err.message) || err) });
  }
}

/* Otwiera na Dysku „sesję wysyłania” dla jednego pliku (pozwala wysłać nawet bardzo duży PDF w częściach). */
function start(z) {
  var rozmiar = Number(z.rozmiar);
  if (!(rozmiar > 0 && rozmiar <= MAKS_ROZMIAR)) return { ok: false, error: 'nieprawidłowy rozmiar pliku' };
  var opis = { name: String(z.nazwa || 'plik').slice(0, 200) };
  if (z.na24) {
    var l24 = stan24();   // bez poczty i bez włączonego usuwania plik na 7 dni w ogóle nie powstaje
    if (!l24.ok) return { ok: false, error: 'link na 7 dni nie jest gotowy — ' + l24.error };
    var zapas = Date.now() + (GODZINY_24H + 6) * 3600000;   // termin zapasowy; właściwy (7 dni) ustawia się, gdy plik dotrze
    opis.parents = [folder(FOLDER_24H)];
    PropertiesService.getScriptProperties().setProperty('zapis24', String(Date.now()));
    opis.properties = { pracownia24: '1', pracownia24do: String(zapas), pracownia24app: podfolderOk(z.podfolder) };
    termin24(zapas, false);
  } else if (z.por) {
    var pz = porStart(z, rozmiar);   // Porównaj AI: plik idzie do folderu porównania (albo do „Wybrane z Porównaj AI”)
    if (!pz.ok || pz.duplikat) return pz;
    opis.name = pz.nazwa; opis.parents = [pz.folder]; opis.properties = pz.wlasciwosci;
  } else {
    var miejsce = miejsceZapisu();
    var celNas = miejsce === 'dysk' ? null : folderNas('Gemini', z.podfolder);
    if (!celNas) miejsce = 'dysk';
    opis.parents = [celNas || folder(z.podfolder)];
    opis.properties = { pracowniaKosz: String(terminKosza(miejsce, Date.now())), pracowniaMiejsce: miejsce };
  }
  var r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=' + (z.na24 ? encodeURIComponent(POLA_24H) : z.por ? encodeURIComponent(POLA_POR) : 'id,name,webViewLink'), {
    method: 'post',
    contentType: 'application/json; charset=UTF-8',
    headers: {
      Authorization: 'Bearer ' + ScriptApp.getOAuthToken(),
      'X-Upload-Content-Type': z.typ || 'application/octet-stream',
      'X-Upload-Content-Length': String(rozmiar)
    },
    payload: JSON.stringify(opis),
    muteHttpExceptions: true,
    followRedirects: false
  });
  var h = r.getAllHeaders();
  var sesja = h['Location'] || h['location'];
  if (r.getResponseCode() !== 200 || !sesja) {
    return { ok: false, error: 'Dysk nie przyjął pliku (' + r.getResponseCode() + ') ' + r.getContentText().slice(0, 200) };
  }
  return { ok: true, sesja: sesja };
}

/* Dosyła jedną część pliku (Pracownia wysyła części po 5 MB). */
function czesc(z) {
  if (!ADRES_SESJI.test(String(z.sesja))) return { ok: false, error: 'nieprawidłowa sesja wysyłania' };
  var bajty = Utilities.base64Decode(z.dane);
  var od = Number(z.od);
  var r = UrlFetchApp.fetch(z.sesja, {
    method: 'put',
    contentType: 'application/octet-stream',
    headers: { 'Content-Range': 'bytes ' + od + '-' + (od + bajty.length - 1) + '/' + z.rozmiar },
    payload: bajty,
    muteHttpExceptions: true,
    followRedirects: false
  });
  return odpowiedz(r, z);
}

/* Po zerwanym połączeniu: pyta Dysk, ile bajtów już dotarło, żeby wysyłać dalej od tego miejsca. */
function stan(z) {
  if (!ADRES_SESJI.test(String(z.sesja))) return { ok: false, error: 'nieprawidłowa sesja wysyłania' };
  var r = UrlFetchApp.fetch(z.sesja, {
    method: 'put',
    headers: { 'Content-Range': 'bytes */' + z.rozmiar },
    payload: '',
    muteHttpExceptions: true,
    followRedirects: false
  });
  return odpowiedz(r, z);
}

function odpowiedz(r, z) {
  var kod = r.getResponseCode();
  if (kod === 308) {
    var h = r.getAllHeaders(), zakres = h['Range'] || h['range'] || '';
    var m = /bytes=0-(\d+)/.exec(zakres);
    return { ok: true, gotowe: false, odebrano: m ? Number(m[1]) + 1 : 0 };
  }
  if (kod === 200 || kod === 201) {
    var f = JSON.parse(r.getContentText());
    if (z.por) return porKoniec(f);
    var out = { ok: true, gotowe: true, id: f.id, nazwa: f.name, folder: z.na24 ? sciezka(z.podfolder) : sciezkaZapisu(z.podfolder), link: linkPodgladu(f) };
    if (z.na24) {
      if (!f.properties) f = plikZDysku(f.id) || f;
      if (f.properties && f.properties.pracownia24 === '1') {
        var g = gotowe24(f);
        out.na24 = true; out.folder = sciezka(FOLDER_24H); out.pobierz = linkPobrania(f.id);
        out.usuniecie = g.usuniecie; out.mail = g.mail; out.mailBlad = g.mailBlad;
      }
    }
    return out;
  }
  return { ok: false, error: 'błąd Dysku (' + kod + ') ' + r.getContentText().slice(0, 200) };
}

/* Folder „Pracownia Fotoksiążki”, a w nim — gdy aplikacja poda nazwę — jej podfolder (np. „Ramki”). */
function folder(podfolder) {
  var p = PropertiesService.getScriptProperties();
  var glowny = znajdz(p, 'folder', null, NAZWA_FOLDERU);
  var pod = podfolderOk(podfolder);
  return pod ? znajdz(p, 'folder:' + pod, glowny, pod) : glowny;
}

function znajdz(p, klucz, rodzic, nazwa) {
  var id = p.getProperty(klucz);
  if (id) {
    try { if (!DriveApp.getFolderById(id).isTrashed()) return id; } catch (e) {}
  }
  var gdzie = rodzic ? DriveApp.getFolderById(rodzic) : null;
  var it = gdzie ? gdzie.getFoldersByName(nazwa) : DriveApp.getFoldersByName(nazwa);
  var f = it.hasNext() ? it.next() : (gdzie ? gdzie.createFolder(nazwa) : DriveApp.createFolder(nazwa));
  p.setProperty(klucz, f.getId());
  return f.getId();
}

function podfolderOk(n) {
  n = String(n || '').trim();
  return NAZWA_PODFOLDERU.test(n) ? n : '';
}

function sciezka(podfolder) {
  var pod = podfolderOk(podfolder);
  return pod ? NAZWA_FOLDERU + '/' + pod : NAZWA_FOLDERU;
}

/* ===================== Zdjęcia Google =====================
   Pracownia prosi o „sesję wyboru”, Ty zaznaczasz zdjęcia w oknie Zdjęć Google, a skrypt pobiera tylko
   zaznaczone zdjęcia i oddaje je Pracowni w częściach. Adresy zdjęć zna tylko skrypt (dostaje je od Google),
   więc skrypt nie pobierze niczego spoza Twojego wyboru. */

function zdjeciaApi(metoda, sciezkaApi, cialo) {
  var opcje = { method: metoda, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true };
  if (cialo) { opcje.contentType = 'application/json; charset=UTF-8'; opcje.payload = JSON.stringify(cialo); }
  var r = UrlFetchApp.fetch(ZDJECIA_API + sciezkaApi, opcje);
  var kod = r.getResponseCode(), tekst = r.getContentText(), j = {};
  try { j = tekst ? JSON.parse(tekst) : {}; } catch (e) { j = {}; }
  if (kod >= 200 && kod < 300) return j;
  throw new Error(bladZdjec(kod, j, tekst));
}

/* Błędy Google po polsku — z tym, co trzeba zrobić. */
function bladZdjec(kod, j, tekst) {
  var e = (j && j.error) || {}, msg = String(e.message || tekst || '').slice(0, 300), st = String(e.status || '');
  var calosc = msg + ' ' + st + ' ' + JSON.stringify(e.details || '');
  if (/SERVICE_DISABLED|has not been used|is disabled|accessNotConfigured/i.test(calosc))
    return 'w projekcie Google Cloud tego skryptu nie jest włączone „Photos Picker API” — włącz je (0_INSTRUKCJA, krok 3, punkt A2)';
  if (/ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficient.*scope|insufficientPermissions/i.test(calosc))
    return 'skrypt nie ma jeszcze zgody na Zdjęcia Google — w edytorze skryptu uruchom funkcję „sprawdz” i zezwól, a potem wdróż nową wersję (0_INSTRUKCJA, krok 3, punkty B4 i B5)';
  if (/FAILED_PRECONDITION/.test(st) && /account/i.test(msg))
    return 'to konto Google nie ma Zdjęć Google (Google: ' + msg + ')';
  if (/FAILED_PRECONDITION/.test(st)) return 'wybór zdjęć jeszcze trwa';
  if (kod === 404) return 'ten wybór zdjęć już wygasł — wybierz zdjęcia jeszcze raz';
  if (kod === 429) return 'Google chwilowo ogranicza liczbę zapytań — spróbuj za minutę';
  return 'Zdjęcia Google odpowiedziały błędem ' + kod + (msg ? ': ' + msg : '');
}

function sekundy(d) { var s = parseFloat(String(d || '')); return isFinite(s) && s >= 0 ? s : null; }
function sesjaOk(s) { return typeof s === 'string' && s.length > 0 && s.length <= 300 && !/[\/?#\s]/.test(s); }

/* Nowa sesja wyboru. ile = 1 (jedno zdjęcie) albo 0 (dowolnie wiele, Google pozwala na 2000). */
function zdjeciaStart(z) {
  var ile = Math.floor(Number(z.ile) || 0), cialo = {};
  if (ile > 0) cialo.pickingConfig = { maxItemCount: String(Math.min(ile, 2000)) };
  var s = zdjeciaApi('post', 'sessions', cialo);
  var p = s.pollingConfig || {};
  return { ok: true, sesja: s.id, adres: s.pickerUri, co: sekundy(p.pollInterval), limit: sekundy(p.timeoutIn), wygasa: s.expireTime || '' };
}

/* Czy już wybrano zdjęcia? */
function zdjeciaStan(z) {
  if (!sesjaOk(z.sesja)) return { ok: false, error: 'nieprawidłowa sesja wyboru zdjęć' };
  var s = zdjeciaApi('get', 'sessions/' + encodeURIComponent(z.sesja));
  var p = s.pollingConfig || {};
  return { ok: true, gotowe: !!s.mediaItemsSet, co: sekundy(p.pollInterval), limit: sekundy(p.timeoutIn) };
}

/* Lista wybranych zdjęć (bez samych plików). Adresy plików zostają w pamięci skryptu na godzinę. */
function zdjeciaLista(z) {
  if (!sesjaOk(z.sesja)) return { ok: false, error: 'nieprawidłowa sesja wyboru zdjęć' };
  var lista = [], token = '', strony = 0, pamiec = {};
  do {
    var j = zdjeciaApi('get', 'mediaItems?sessionId=' + encodeURIComponent(z.sesja) + '&pageSize=100' +
                              (token ? '&pageToken=' + encodeURIComponent(token) : ''));
    (j.mediaItems || []).forEach(function (m) {
      var f = m.mediaFile || {}, md = f.mediaFileMetadata || {};
      var poz = { id: String(m.id || ''), rodzaj: m.type || '', czas: m.createTime || '', nazwa: f.filename || '',
                  typ: f.mimeType || '', w: Number(md.width) || 0, h: Number(md.height) || 0 };
      if (!poz.id) return;
      lista.push(poz);
      if (f.baseUrl) pamiec[kluczZdjecia(z.sesja, poz.id)] = JSON.stringify({ u: f.baseUrl, t: poz.typ, w: poz.w, h: poz.h });
    });
    token = j.nextPageToken || '';
  } while (token && ++strony < 30);
  zapamietaj(pamiec);
  return { ok: true, pozycje: lista };
}

/* Jedna część jednego zdjęcia. JPEG, PNG, WebP, GIF: oryginał (z danymi EXIF — Google usuwa tylko miejsce).
   HEIC i inne formaty, których przeglądarka nie otworzy: JPEG w pełnej rozdzielczości, a do tego data
   i godzina zrobienia zdjęcia odczytane z oryginału (Pracownia wpisze je do pliku JPEG). */
function zdjeciaPobierz(z) {
  if (!sesjaOk(z.sesja) || !z.id) return { ok: false, error: 'nieprawidłowe zdjęcie' };
  var poz = znajdzZdjecie(z.sesja, String(z.id));
  if (!poz) return { ok: false, error: 'nie ma takiego zdjęcia w tym wyborze — wybierz zdjęcia jeszcze raz' };
  var wprost = ZDJECIA_WPROST.test(poz.t || '');
  var bok = function (x) { x = Math.round(Number(x) || 0); return x > 0 ? Math.min(x, 16383) : 16383; };
  var r = pobierzZdjecie(poz.u + (wprost ? '=d' : '=w' + bok(poz.w) + '-h' + bok(poz.h)));
  var bajty = r.getContent();
  var od = Math.max(0, Math.floor(Number(z.od) || 0));
  var ile = Math.min(CZESC_ZDJECIA, Math.max(1, Math.floor(Number(z.ile) || CZESC_ZDJECIA)));
  var typ = (naglowek(r, 'Content-Type').split(';')[0] || '').trim() || (wprost ? poz.t : 'image/jpeg');
  var calosc = od === 0 && bajty.length <= ile;   // zwykle całe zdjęcie mieści się w jednej części
  var out = { ok: true, od: od, rozmiar: bajty.length, typ: typ, przerobione: !wprost,
              suma: calosc ? '' : hex(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, bajty)),   // przy kilku częściach: czy to ten sam plik
              dane: Utilities.base64Encode(calosc ? bajty : bajty.slice(od, od + ile)) };
  if (!wprost && od === 0) {
    try { out.exif = exifZBajtow(pobierzZdjecie(poz.u + '=d').getContent()); } catch (e) { out.exif = null; }
  }
  return out;
}

/* Koniec wyboru: Google kasuje sesję (zdjęcia w Zdjęciach Google zostają, jak były). */
function zdjeciaKoniec(z) {
  if (!sesjaOk(z.sesja)) return { ok: true };
  try { zdjeciaApi('delete', 'sessions/' + encodeURIComponent(z.sesja)); } catch (e) {}
  return { ok: true };
}

/* Sprawdzenie z Pracowni („Sprawdź połączenie”): czy Google pozwala skryptowi otworzyć okno wyboru. */
function zdjeciaTest() {
  var s = zdjeciaApi('post', 'sessions', { pickingConfig: { maxItemCount: '1' } });
  try { zdjeciaApi('delete', 'sessions/' + encodeURIComponent(s.id)); } catch (e) {}
  return { ok: true, zdjecia: true };
}

function pobierzZdjecie(adres) {
  var r = UrlFetchApp.fetch(adres, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  var kod = r.getResponseCode();
  if (kod === 200) return r;
  if (kod === 401 || kod === 403) throw new Error('Zdjęcia Google nie oddały zdjęcia (' + kod + ') — wybór zdjęć jest ważny godzinę; wybierz je jeszcze raz');
  if (kod === 404) throw new Error('tego zdjęcia nie ma już w Zdjęciach Google');
  throw new Error('Zdjęcia Google odpowiedziały błędem ' + kod + ' przy pobieraniu zdjęcia');
}

function naglowek(r, nazwa) {
  var h = r.getHeaders() || {}, n = nazwa.toLowerCase();
  for (var k in h) if (String(k).toLowerCase() === n) return String(h[k]);
  return '';
}

function kluczZdjecia(sesja, id) {
  return 'zdj:' + hex(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(sesja) + '|' + String(id), Utilities.Charset.UTF_8));
}

function hex(b) {
  var s = '';
  for (var i = 0; i < b.length; i++) s += ('0' + (b[i] & 255).toString(16)).slice(-2);
  return s;
}

function zapamietaj(pamiec) {
  var c = CacheService.getScriptCache(), klucze = Object.keys(pamiec);
  for (var i = 0; i < klucze.length; i += 100) {
    var paczka = {};
    klucze.slice(i, i + 100).forEach(function (k) { paczka[k] = pamiec[k]; });
    c.putAll(paczka, PAMIEC_ZDJEC);
  }
}

function znajdzZdjecie(sesja, id) {
  var c = CacheService.getScriptCache(), k = kluczZdjecia(sesja, id), v = c.get(k);
  if (!v) { zdjeciaLista({ sesja: sesja }); v = c.get(k); }   // pamięć skryptu bywa czyszczona wcześniej — pytamy Google jeszcze raz
  try { return v ? JSON.parse(v) : null; } catch (e) { return null; }
}

/* Data i godzina zrobienia zdjęcia z danych EXIF w pliku (także w HEIC: szukamy bloku „Exif” z nagłówkiem TIFF).
   Zwraca { data: 'RRRR:MM:DD GG:MM:SS', strefa: '+02:00' albo '' } albo null. */
function exifZBajtow(b) {
  var n = Math.min(b.length, 16 * 1024 * 1024);
  for (var i = 0; i + 16 < n; i++) {
    if (b[i] !== 69 || b[i + 1] !== 120 || b[i + 2] !== 105 || b[i + 3] !== 102 || b[i + 4] !== 0 || b[i + 5] !== 0) continue;
    var w = czytajTiff(b, i + 6);
    if (w) return w;
  }
  return null;
}

function czytajTiff(b, t) {
  var u8 = function (o) { return o < b.length ? b[o] & 255 : 0; };
  var le = u8(t) === 0x49 && u8(t + 1) === 0x49, be = u8(t) === 0x4D && u8(t + 1) === 0x4D;
  if (!le && !be) return null;
  var u16 = function (o) { return le ? u8(o) | (u8(o + 1) << 8) : (u8(o) << 8) | u8(o + 1); };
  var u32 = function (o) {
    return le ? (u8(o) | (u8(o + 1) << 8) | (u8(o + 2) << 16)) + u8(o + 3) * 16777216
              : u8(o) * 16777216 + ((u8(o + 1) << 16) | (u8(o + 2) << 8) | u8(o + 3));
  };
  if (u16(t + 2) !== 42) return null;
  var tekst = function (e) {
    var ile = u32(e + 4), o = ile > 4 ? t + u32(e + 8) : e + 8, s = '';
    for (var k = 0; k < ile - 1 && k < 64; k++) { var c = u8(o + k); if (!c) break; s += String.fromCharCode(c); }
    return s;
  };
  var ifd = function (off, chce) {
    var w = {}, p = t + off;
    if (!(off > 0) || p + 2 > b.length) return w;
    var ile = u16(p);
    for (var k = 0; k < ile && k < 500; k++) {
      var e = p + 2 + k * 12;
      if (e + 12 > b.length) break;
      var tag = u16(e), typ = u16(e + 2);
      if (chce.indexOf(tag) < 0) continue;
      if (typ === 2) w[tag] = tekst(e); else if (typ === 4) w[tag] = u32(e + 8);
    }
    return w;
  };
  var i0 = ifd(u32(t + 4), [0x0132, 0x8769]);
  var ex = i0[0x8769] ? ifd(i0[0x8769], [0x9003, 0x9004, 0x9011]) : {};
  var data = ex[0x9003] || ex[0x9004] || i0[0x0132] || '';
  if (!/^\d{4}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}/.test(data)) return null;
  var strefa = String(ex[0x9011] || '');
  return { data: data.slice(0, 19), strefa: /^[+-]\d{2}:\d{2}$/.test(strefa) ? strefa : '' };
}

/* Uruchom ręcznie po każdej aktualizacji skryptu (krok „sprawdz”) — nadaje uprawnienia, tworzy folder na Dysku,
   sprawdza Zdjęcia Google i link na 7 dni. Potem: Wdróż → Zarządzaj wdrożeniami → ołówek → Nowa wersja → Wdróż. */
function sprawdz() {
  var id = folder();
  Logger.log('Folder na Dysku: ' + DriveApp.getFolderById(id).getName());
  try {
    UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/about?fields=user', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }
    });
    Logger.log('Zapis na Dysk: działa.');
  } catch (e) {
    Logger.log('Zapis na Dysk: NIE działa — w projekcie Google Cloud włącz „Google Drive API” (0_INSTRUKCJA, krok 3, punkt A2), potem uruchom „sprawdz” jeszcze raz. Google: ' + ((e && e.message) || e));
  }
  try {
    zdjeciaTest();
    Logger.log('Zdjęcia Google: działa.');
  } catch (e) {
    Logger.log('Zdjęcia Google: jeszcze nie działa — ' + ((e && e.message) || e));
  }
  try {
    var l24 = stan24();
    if (!l24.ok) throw new Error(l24.error);
    proba24();
    MailApp.sendEmail({ to: l24.mail, name: 'Pracownia Fotoksiążki', subject: 'Pracownia Fotoksiążki: link na 7 dni działa',
      body: 'To wiadomość próbna ze skryptu Pracowni. Na ten adres będą przychodzić linki do plików wysłanych przyciskiem „Link na 7 dni” i potwierdzenia, że plik zniknął z Dysku.' });
    Logger.log('Link na 7 dni: działa. Plik próbny zapisany i usunięty, wiadomość próbna poszła na ' + l24.mail + ', sprawdzanie co ' + CO_ILE_MINUT_24H + ' minut.');
  } catch (e) {
    Logger.log('Link na 7 dni: jeszcze nie działa — ' + ((e && e.message) || e));
  }
  try {
    plikiProjektu();
    wyzwalaczAktualizacji();
    var w = JSON.parse(pobierzZGithuba('wersja.json'));
    PropertiesService.getScriptProperties().setProperty('wdrozona', String(WERSJA_SKRYPTU));
    Logger.log('Aktualizacje bez komputera: działają (raz dziennie ok. 4:00; na GitHubie jest wersja ' + w.wersja + ', ta ma ' + WERSJA_SKRYPTU + ').');
  } catch (e) {
    Logger.log('Aktualizacje bez komputera: jeszcze nie działają — ' + ((e && e.message) || e));
  }
}

/* ===================== Link na 7 dni (od wersji 4) =====================
   Pracownia wysyła plik do podfolderu „Na 7 dni”. Gdy plik dotrze, skrypt wysyła Ci wiadomość z linkiem,
   a po 7 dniach sam usuwa plik z Dysku NA STAŁE (nie do kosza) i wysyła drugą wiadomość.
   Skrypt usuwa wyłącznie pliki, które sam oznaczył przy zapisie (znacznik „pracownia24” we właściwościach pliku)
   — niczego innego na Dysku nie rusza. Bez działającej poczty i bez włączonego sprawdzania (wyzwalacz czasowy)
   plik na 7 dni w ogóle nie powstaje. */

/* Czy wszystko jest gotowe: adres, poczta, sprawdzanie co kilkanaście minut. Tworzy wyzwalacz, gdy go nie ma. */
function stan24() {
  try {
    var adres = adresMail();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adres)) return { ok: false, error: 'brak adresu e-mail (MAIL_24H w skrypcie)' };
    if (MailApp.getRemainingDailyQuota() < 2) return { ok: false, error: 'dzienny limit wiadomości Google jest wyczerpany — spróbuj jutro' };
    wyzwalacz24();
    wyzwalaczAktualizacji();
    return { ok: true, mail: adres };
  } catch (e) {
    return { ok: false, error: 'skrypt nie ma jeszcze zgody na wysyłanie wiadomości i pracę w tle — w edytorze skryptu uruchom funkcję „sprawdz”, zezwól, a potem wdróż nową wersję (0_INSTRUKCJA, „Link na 7 dni”). Google: ' + String((e && e.message) || e).slice(0, 160) };
  }
}

function adresMail() {
  var a = String(MAIL_24H || '').trim();
  if (!a) a = String(Session.getEffectiveUser().getEmail() || '').trim();
  return a;
}

function wyzwalacz24() {
  var jest = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sprzatanie24'; });
  if (!jest) ScriptApp.newTrigger('sprzatanie24').timeBased().everyMinutes(CO_ILE_MINUT_24H).create();
}

function dysk(metoda, adres, cialo) {
  var opcje = { method: metoda, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true };
  if (cialo) { opcje.contentType = 'application/json; charset=UTF-8'; opcje.payload = JSON.stringify(cialo); }
  return UrlFetchApp.fetch(adres, opcje);
}

var POLA_24H = 'id,name,size,createdTime,trashed,webViewLink,properties';

function plikZDysku(id) {
  var r = dysk('get', DRIVE_API + '/' + encodeURIComponent(id) + '?fields=' + encodeURIComponent(POLA_24H));
  return r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : null;
}

function wlasciwosci(id, w) {
  var r = dysk('patch', DRIVE_API + '/' + encodeURIComponent(id) + '?fields=id', { properties: w });
  if (r.getResponseCode() !== 200) throw new Error('Dysk nie zapisał terminu usunięcia (' + r.getResponseCode() + ')');
}

/* Wszystkie pliki oznaczone przez ten skrypt (także te, które sam przeniosłeś do kosza — po terminie znikną na stałe). */
function pliki24() {
  var lista = [], token = '', strony = 0;
  var q = encodeURIComponent("properties has { key='pracownia24' and value='1' }");
  do {
    var r = dysk('get', DRIVE_API + '?q=' + q + '&spaces=drive&pageSize=100&fields=' + encodeURIComponent('nextPageToken,files(' + POLA_24H + ')') +
                        (token ? '&pageToken=' + encodeURIComponent(token) : ''));
    if (r.getResponseCode() !== 200) throw new Error('Dysk nie podał listy plików (' + r.getResponseCode() + ') ' + r.getContentText().slice(0, 160));
    var j = JSON.parse(r.getContentText());
    (j.files || []).forEach(function (f) { lista.push(f); });
    token = j.nextPageToken || '';
  } while (token && ++strony < 20);
  return lista;
}

/* Plik dotarł na Dysk: ustaw termin (7 dni od teraz) i wyślij wiadomość z linkiem. Wiadomość idzie tylko raz. */
function gotowe24(f) {
  var w = f.properties || {}, doKiedy = Number(w.pracownia24do) || 0, out = { mail: adresMail(), mailBlad: '' };
  if (w.pracownia24mail === 'blad') out.mailBlad = 'wiadomość z linkiem nie została wysłana';
  if (!w.pracownia24mail) {
    doKiedy = Date.now() + GODZINY_24H * 3600000;
    wlasciwosci(f.id, { pracownia24do: String(doKiedy), pracownia24mail: '1' });
    termin24(doKiedy, false);
    try { mailLink(f, doKiedy); }
    catch (e) {
      out.mailBlad = String((e && e.message) || e).slice(0, 200);
      try { wlasciwosci(f.id, { pracownia24mail: 'blad' }); } catch (e2) {}
    }
  }
  out.usuniecie = new Date(doKiedy).toISOString();
  return out;
}

/* Uruchamia się samo co kilkanaście minut (wyzwalacz czasowy): usuwa pliki, którym minął termin. */
function sprzatanie24(wymus) {
  try { sprzataniePor(wymus === true); } catch (ePor) { Logger.log('Porównaj AI — sprzątanie: ' + ((ePor && ePor.message) || ePor)); }
  try { if (!PropertiesService.getScriptProperties().getProperty('folder:' + FOLDER_NAS + '/ChatGPT')) folderyStale(); } catch (eS) { Logger.log('Foldery stałe: ' + eS.message); }
  try { porzadekZapisu(false); } catch (eK) { Logger.log('Porządek zapisu: ' + ((eK && eK.message) || eK)); }
  /* Wyzwalacz co kilkanaście minut: Dysk pytany tylko, gdy minął termin, niedawno był zapis albo minęła doba od pełnego sprawdzenia */
  var pw = PropertiesService.getScriptProperties(), t0 = Date.now();
  if (wymus !== true) {
    var tt = Number(pw.getProperty('termin24')) || 0, zap = Number(pw.getProperty('zapis24')) || 0, pel = Number(pw.getProperty('pelne24')) || 0;
    if ((!tt || t0 < tt) && t0 - zap > 2 * 3600000 && t0 - pel < 24 * 3600000) return;
  }
  pw.setProperty('pelne24', String(t0));
  var blokada = LockService.getScriptLock();
  if (!blokada.tryLock(5000)) return;
  try {
    var teraz = Date.now(), lista = pliki24(), nastepny = 0;
    for (var i = 0; i < lista.length; i++) {
      var f = lista[i];
      try {
        var w = f.properties || {}, powstal = Date.parse(f.createdTime) || teraz;
        var doKiedy = Number(w.pracownia24do) || (powstal + GODZINY_24H * 3600000);
        if (teraz >= doKiedy) { usun24(f); continue; }
        if (!nastepny || doKiedy < nastepny) nastepny = doKiedy;
        if (!w.pracownia24mail && teraz - powstal > 10 * 60000) {
          /* plik dotarł, ale Pracownia nie odebrała potwierdzenia (np. zerwane połączenie): wiadomość z linkiem idzie teraz */
          var termin = powstal + GODZINY_24H * 3600000;
          wlasciwosci(f.id, { pracownia24do: String(termin), pracownia24mail: '1' });
          try { mailLink(f, termin); } catch (e1) { try { wlasciwosci(f.id, { pracownia24mail: 'blad' }); } catch (e2) {} }
        }
      } catch (e) { blad24(f, e); if (!nastepny || teraz < nastepny) nastepny = teraz; }
    }
    termin24(nastepny, true);
  } finally {
    blokada.releaseLock();
  }
}

/* Najbliższy termin usunięcia (pamięć skryptu). Gdy wyzwalacz czasowy z jakiegoś powodu nie zadziała,
   skrypt posprząta przy okazji dowolnego zapytania z Pracowni (zapasowe24 w doPost). */
function termin24(ms, nadpisz) {
  var p = PropertiesService.getScriptProperties(), bylo = Number(p.getProperty('termin24')) || 0;
  if (!ms) { if (nadpisz) p.deleteProperty('termin24'); return; }
  if (nadpisz || !bylo || ms < bylo) p.setProperty('termin24', String(ms));
}

function zapasowe24() {
  try {
    var p = PropertiesService.getScriptProperties();
    var t = Number(p.getProperty('termin24')) || 0, tp = Number(p.getProperty('terminPor')) || 0;
    if (t && Date.now() > t + 2 * CO_ILE_MINUT_24H * 60000) sprzatanie24();
    else if (tp && Date.now() > tp + 2 * CO_ILE_MINUT_24H * 60000) sprzataniePor(false);
  } catch (e) {}
}

function usun24(f) {
  var r = dysk('delete', DRIVE_API + '/' + encodeURIComponent(f.id));
  var kod = r.getResponseCode();
  if (kod === 404) return;   // pliku już nie ma
  if (kod !== 204 && kod !== 200) throw new Error('Dysk nie usunął pliku (' + kod + ') ' + r.getContentText().slice(0, 160));
  PropertiesService.getScriptProperties().deleteProperty('blad24:' + f.id);
  if ((f.properties || {}).pracownia24test === '1') return;   // plik próbny z funkcji „sprawdz” — bez wiadomości
  try { mailUsuniety(f); } catch (e) { Logger.log('Plik usunięty, ale wiadomość nie wyszła: ' + ((e && e.message) || e)); }
}

/* Usunięcie się nie udało: skrypt spróbuje ponownie przy następnym sprawdzeniu, a Ty dostaniesz ostrzeżenie (najwyżej raz na 12 godzin). */
function blad24(f, e) {
  var p = PropertiesService.getScriptProperties(), klucz = 'blad24:' + f.id, ostatnio = Number(p.getProperty(klucz)) || 0;
  Logger.log('Link na 7 dni: „' + f.name + '” — ' + ((e && e.message) || e));
  if (Date.now() - ostatnio < 12 * 3600000) return;
  p.setProperty(klucz, String(Date.now()));
  try {
    MailApp.sendEmail({ to: adresMail(), name: 'Pracownia Fotoksiążki',
      subject: 'Uwaga: nie udało się usunąć pliku z Dysku — ' + f.name,
      body: 'Skrypt Pracowni nie mógł usunąć pliku „' + f.name + '” z folderu „' + sciezka(FOLDER_24H) + '” na Twoim Dysku Google.\n' +
            'Spróbuje ponownie za ' + CO_ILE_MINUT_24H + ' minut. Możesz też usunąć plik ręcznie:\n' + linkPodgladu(f) + '\n\n' +
            'Powód: ' + String((e && e.message) || e).slice(0, 300) });
  } catch (e2) {}
}

function linkPodgladu(f) { return f.webViewLink || ('https://drive.google.com/file/d/' + f.id + '/view'); }
function linkPobrania(id) { return 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(id); }
function htmlEsc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

function rozmiarPL(n) {
  n = Number(n) || 0;
  if (n >= 1048576) return (n / 1048576).toFixed(n >= 104857600 ? 0 : 1).replace('.', ',') + ' MB';
  return Math.max(1, Math.round(n / 1024)) + ' KB';
}

/* Data po polsku w czasie polskim, np. „czwartek, 12 listopada 2026, 06:45”. */
function kiedyPL(ms) {
  var dni = { Mon: 'poniedziałek', Tue: 'wtorek', Wed: 'środa', Thu: 'czwartek', Fri: 'piątek', Sat: 'sobota', Sun: 'niedziela' };
  var mies = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  var c = Utilities.formatDate(new Date(ms), 'Europe/Warsaw', 'EEE|d|M|yyyy|HH:mm').split('|');
  return (dni[c[0]] || c[0]) + ', ' + c[1] + ' ' + (mies[Number(c[2]) - 1] || c[2]) + ' ' + c[3] + ', ' + c[4];
}

function mailLink(f, doKiedy) {
  var nazwa = String(f.name || 'plik'), rozmiar = rozmiarPL(f.size), pobierz = linkPobrania(f.id), podglad = linkPodgladu(f), kiedy = kiedyPL(doKiedy);
  var app = String((f.properties || {}).pracownia24app || '');
  MailApp.sendEmail({
    to: adresMail(), name: 'Pracownia Fotoksiążki',
    subject: 'Link na 7 dni: ' + nazwa,
    body: 'Plik z Pracowni Fotoksiążki' + (app ? ' (' + app + ')' : '') + ' jest na Twoim Dysku Google.\n\n' +
          'Plik: ' + nazwa + ' (' + rozmiar + ')\n' +
          'Pobierz: ' + pobierz + '\n' +
          'Podgląd na Dysku: ' + podglad + '\n\n' +
          'Link działa po zalogowaniu na Twoje konto Google.\n' +
          'Plik zniknie sam: ' + kiedy + ' (' + CZAS_24H + ' od zapisu). Dostaniesz wtedy drugą wiadomość.',
    htmlBody: '<div style="font:16px/1.5 Arial,sans-serif;color:#1C201B;max-width:560px">' +
          '<p>Plik z Pracowni Fotoksiążki' + (app ? ' (' + htmlEsc(app) + ')' : '') + ' jest na Twoim Dysku Google.</p>' +
          '<p style="margin:0 0 4px"><b>' + htmlEsc(nazwa) + '</b> (' + rozmiar + ')</p>' +
          '<p style="margin:18px 0"><a href="' + htmlEsc(pobierz) + '" style="display:inline-block;background:#C1401F;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px">Pobierz plik</a>' +
          ' &nbsp; <a href="' + htmlEsc(podglad) + '" style="color:#C1401F">Podgląd na Dysku</a></p>' +
          '<p>Link działa po zalogowaniu na Twoje konto Google.</p>' +
          '<p>Plik zniknie sam: <b>' + kiedy + '</b> (' + CZAS_24H + ' od zapisu). Dostaniesz wtedy drugą wiadomość.</p></div>'
  });
}

function mailUsuniety(f) {
  var nazwa = String(f.name || 'plik'), rozmiar = rozmiarPL(f.size), powstal = Date.parse(f.createdTime);
  var kiedy = powstal ? ' Zapisany: ' + kiedyPL(powstal) + '.' : '';
  MailApp.sendEmail({
    to: adresMail(), name: 'Pracownia Fotoksiążki',
    subject: 'Usunięto z Dysku: ' + nazwa,
    body: 'Plik „' + nazwa + '” (' + rozmiar + ') został usunięty z Twojego Dysku Google na stałe — minęło ' + CZAS_24H + ' od zapisu.' + kiedy + '\n' +
          'Link z poprzedniej wiadomości już nie działa.',
    htmlBody: '<div style="font:16px/1.5 Arial,sans-serif;color:#1C201B;max-width:560px">' +
          '<p>Plik <b>' + htmlEsc(nazwa) + '</b> (' + rozmiar + ') został usunięty z Twojego Dysku Google na stałe — minęło ' + CZAS_24H + ' od zapisu.' + kiedy + '</p>' +
          '<p>Link z poprzedniej wiadomości już nie działa.</p></div>'
  });
}

/* Próba z funkcji „sprawdz”: mały plik z terminem, który już minął — skrypt musi go znaleźć i usunąć na stałe. */
function proba24() {
  var plik = DriveApp.getFolderById(folder(FOLDER_24H)).createFile('Pracownia - plik próbny (zaraz zniknie).txt', 'Plik próbny Pracowni Fotoksiążki.');
  var id = plik.getId();
  wlasciwosci(id, { pracownia24: '1', pracownia24do: String(Date.now() - 60000), pracownia24mail: '1', pracownia24test: '1' });
  for (var k = 0; k < 6; k++) {   // Dysk potrzebuje czasem kilku sekund, zanim pokaże nowy plik w wyszukiwaniu
    sprzatanie24(true);
    if (dysk('get', DRIVE_API + '/' + encodeURIComponent(id) + '?fields=id').getResponseCode() === 404) return;
    Utilities.sleep(2500);
  }
  try { plik.setTrashed(true); } catch (e) {}
  throw new Error('plik próbny nie został usunięty — w projekcie Google Cloud sprawdź, czy włączone jest „Google Drive API”');
}

/* ===================== Aktualizuje się sam (od wersji 5) =====================
   Raz dziennie (ok. 4:00) skrypt sprawdza na GitHubie (karolmla/pracownia-kod, folder „skrypt”), czy jest nowsza wersja.
   Jeśli jest: sprawdza sumę kontrolną, wstawia do nowego kodu Twój kod dostępu i adres e-mail (na GitHubie ich nie ma),
   podmienia kod, tworzy nową wersję i przestawia na nią wdrożenie — adres skryptu się nie zmienia. Dostajesz wiadomość.
   Wersja, która potrzebowałaby NOWYCH zgód Google, nie instaluje się sama: dostajesz wiadomość, że trzeba to zrobić
   przy komputerze. Wyłączenie: AKTUALIZUJ_SAM = false. */

function pobierzZGithuba(plik) {
  var r = UrlFetchApp.fetch(AKTUALIZACJE + plik + '?t=' + Date.now(), { muteHttpExceptions: true, followRedirects: true });
  if (r.getResponseCode() !== 200) throw new Error('GitHub nie podał pliku ' + plik + ' (' + r.getResponseCode() + ')');
  return r.getContentText('UTF-8');
}

function sha256(tekst) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tekst, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function skryptApi(metoda, sciezkaApi, cialo) {
  var opcje = { method: metoda, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true };
  if (cialo) { opcje.contentType = 'application/json; charset=UTF-8'; opcje.payload = JSON.stringify(cialo); }
  var r = UrlFetchApp.fetch('https://script.googleapis.com/v1/projects/' + ScriptApp.getScriptId() + sciezkaApi, opcje);
  var kod = r.getResponseCode(), t = r.getContentText(), j = {};
  try { j = JSON.parse(t || '{}'); } catch (e) {}
  if (kod >= 200 && kod < 300) return j;
  var m = String((j.error && j.error.message) || t).slice(0, 300);
  if (/has not enabled the Apps Script API/i.test(m))
    throw new Error('Włącz „Google Apps Script API” w ustawieniach: https://script.google.com/home/usersettings (raz, przełącznik „Włączone”).');
  if (/has not been used in project|is disabled|SERVICE_DISABLED/i.test(m))
    throw new Error('W projekcie Google Cloud skryptu włącz „Apps Script API” (to ten sam projekt co dla Zdjęć Google: console.cloud.google.com → „Interfejsy API i usługi” → „Włącz interfejsy API” → Apps Script API → „Włącz”).');
  throw new Error('Apps Script API: ' + kod + ' ' + m);
}

/* Nowy kod z GitHuba + Twoje dane (kod dostępu, adres e-mail). Na GitHubie są w tym miejscu znaczniki. */
function wstawDane(szablon) {
  var zn = '__';   // znaczniki składane z kawałków, żeby nie występowały w tym kodzie dosłownie
  var zamiany = [["var KOD_DOSTEPU = '" + zn + 'KOD_DOSTEPU' + zn + "';", "var KOD_DOSTEPU = '" + KOD_DOSTEPU + "';"],
                 ["var MAIL_24H = '" + zn + 'MAIL_24H' + zn + "';", "var MAIL_24H = '" + MAIL_24H + "';"]];
  if (/['\\\n]/.test(KOD_DOSTEPU + MAIL_24H)) throw new Error('kod dostępu albo adres e-mail ma niedozwolony znak');
  zamiany.forEach(function (z) {
    if (szablon.split(z[0]).length !== 2) throw new Error('nowy kod nie ma miejsca na Twoje dane (' + z[0].slice(4, 15) + ')');
    szablon = szablon.replace(z[0], function () { return z[1]; });
  });
  return szablon;
}

function plikiProjektu() {
  var pliki = (skryptApi('get', '/content').files || []);
  var kod = pliki.filter(function (f) { return f.type === 'SERVER_JS'; }), man = pliki.filter(function (f) { return f.name === 'appsscript'; })[0];
  if (kod.length !== 1 || !man) throw new Error('projekt ma ' + kod.length + ' plików z kodem — aktualizacja automatyczna obsługuje jeden');
  return { kod: kod[0], manifest: man, inne: pliki.filter(function (f) { return f !== kod[0] && f !== man; }) };
}

/* Tworzy wersję z bieżącego kodu i przestawia na nią wdrożenie aplikacji internetowej (adres zostaje ten sam). */
function wdrozBiezacy(opis, wersja) {
  var v = skryptApi('post', '/versions', { description: opis }).versionNumber;
  if (!v) throw new Error('Google nie utworzył nowej wersji');
  var lista = (skryptApi('get', '/deployments').deployments || []).filter(function (d) {
    return d.deploymentConfig && d.deploymentConfig.versionNumber && (d.entryPoints || []).some(function (e) { return e.entryPointType === 'WEB_APP'; });
  });
  if (!lista.length) throw new Error('nie znalazłem wdrożenia aplikacji internetowej');
  lista.forEach(function (d) {
    skryptApi('put', '/deployments/' + encodeURIComponent(d.deploymentId), { deploymentConfig: {
      scriptId: ScriptApp.getScriptId(), versionNumber: v, manifestFileName: 'appsscript', description: opis } });
  });
  PropertiesService.getScriptProperties().setProperty('wdrozona', String(wersja));
  return v;
}

/* Uruchamia się samo raz dziennie (wyzwalacz) — można też ręcznie z edytora. */
function aktualizacja() {
  if (!AKTUALIZUJ_SAM) return 'wyłączone';
  var blokada = LockService.getScriptLock();
  if (!blokada.tryLock(20000)) return 'zajęte';
  var p = PropertiesService.getScriptProperties();
  try {
    /* kod został już podmieniony, ale wdrożenie się nie udało — dokończ */
    var wdrozona = Number(p.getProperty('wdrozona')) || 0;
    if (wdrozona && wdrozona < WERSJA_SKRYPTU) {
      wdrozBiezacy('Pracownia: wersja ' + WERSJA_SKRYPTU + ' (dokończenie aktualizacji)', WERSJA_SKRYPTU);
      mailAktualizacji('Skrypt Pracowni: wersja ' + WERSJA_SKRYPTU + ' działa', 'Dokończyłem aktualizację skryptu Pracowni do wersji ' + WERSJA_SKRYPTU + '. Adres skryptu się nie zmienił — niczego nie musisz robić.');
      return 'dokończono ' + WERSJA_SKRYPTU;
    }
    var info = JSON.parse(pobierzZGithuba('wersja.json'));
    var nowa = Number(info.wersja) || 0;
    if (nowa <= WERSJA_SKRYPTU) {
      p.deleteProperty('aktBlad'); kopieChatGPT(true);
      try { folderyStale(); } catch (eS) { Logger.log('Foldery stałe: ' + eS.message); }
      try { porzadekZapisu(false); } catch (eK) { Logger.log('Porządek zapisu: ' + ((eK && eK.message) || eK)); }
      return 'aktualna ' + WERSJA_SKRYPTU;
    }
    var szablon = pobierzZGithuba(info.skrypt || 'Dysk_Google_skrypt.gs'), manifest = pobierzZGithuba(info.manifest || 'appsscript.json');
    if (sha256(szablon) !== info.sha256Skrypt || sha256(manifest) !== info.sha256Manifest)
      throw new Error('suma kontrolna nowego kodu się nie zgadza — spróbuję jutro');
    if (szablon.indexOf('var WERSJA_SKRYPTU = ' + nowa + ';') < 0) throw new Error('numer wersji w nowym kodzie się nie zgadza');
    var nowyMan = JSON.parse(manifest), pr = plikiProjektu(), staryMan = JSON.parse(pr.manifest.source);
    var brak = (nowyMan.oauthScopes || []).filter(function (z) { return (staryMan.oauthScopes || []).indexOf(z) < 0; });
    if (brak.length || JSON.stringify(nowyMan.webapp) !== JSON.stringify(staryMan.webapp)) {
      if (p.getProperty('aktZgoda') !== String(nowa)) {
        p.setProperty('aktZgoda', String(nowa));
        mailAktualizacji('Skrypt Pracowni: wersja ' + nowa + ' czeka na Ciebie',
          'Jest nowa wersja skryptu Pracowni (' + nowa + '): ' + (info.opis || '') + '\n\nPotrzebuje nowej zgody Google, więc nie zainstaluje się sama. ' +
          'Przy komputerze zrób kroki z 0_INSTRUKCJA (rozdział „Skrypt Google”). Do tego czasu wszystko działa jak dotąd.');
      }
      return 'czeka na zgodę ' + nowa;
    }
    var kod = wstawDane(szablon);
    skryptApi('put', '/content', { files: pr.inne.concat([
      { name: pr.kod.name, type: 'SERVER_JS', source: kod },
      { name: 'appsscript', type: 'JSON', source: manifest }]) });
    p.setProperty('wdrozona', String(WERSJA_SKRYPTU));   // nowy kod już jest; wdrożenie poniżej (gdyby się nie udało — jutro dokończy go nowy kod)
    wdrozBiezacy('Pracownia: wersja ' + nowa + ' (aktualizacja automatyczna)', nowa);
    p.deleteProperty('aktBlad');
    mailAktualizacji('Skrypt Pracowni zaktualizował się sam: wersja ' + nowa,
      'Skrypt Pracowni na Twoim koncie Google ma teraz wersję ' + nowa + '.\n' + (info.opis ? 'Co nowego: ' + info.opis + '\n' : '') +
      'Adres skryptu, kod dostępu i ustawienia zostały bez zmian — niczego nie musisz robić.');
    return 'zaktualizowano do ' + nowa;
  } catch (e) {
    var m = String((e && e.message) || e), ost = JSON.parse(p.getProperty('aktBlad') || '{}'), teraz = Date.now();
    Logger.log('Aktualizacja: ' + m);
    var od = ost.m === m ? (ost.od || teraz) : teraz, wyslana = ost.m === m ? (ost.t || 0) : 0;
    /* GitHub chwilowo niedostępny — wiadomość dopiero, gdy trwa to 3 dni; inna przeszkoda — od razu; ta sama najwyżej raz na 3 dni */
    var czas = /^GitHub nie podał/.test(m) ? teraz - od >= 3 * 86400000 - 3600000 : true;
    p.setProperty('aktBlad', JSON.stringify({ m: m, od: od, t: wyslana }));
    if (czas && teraz - wyslana > 3 * 86400000 - 3600000) {
      p.setProperty('aktBlad', JSON.stringify({ m: m, od: od, t: teraz }));
      mailAktualizacji('Skrypt Pracowni: aktualizacja się nie udała', 'Skrypt Pracowni nie mógł się dziś zaktualizować. Wszystko działa jak dotąd, spróbuje jutro.\n\nPowód: ' + m);
    }
    return 'błąd: ' + m;
  } finally {
    blokada.releaseLock();
  }
}

function mailAktualizacji(temat, tresc) {
  try { MailApp.sendEmail({ to: adresMail(), name: 'Pracownia Fotoksiążki', subject: temat, body: tresc }); } catch (e) { Logger.log('Wiadomość nie wyszła: ' + ((e && e.message) || e)); }
}

/* ===================== Miejsce zapisu i kosz po 2 tygodniach (od wersji 9) =====================
   Jedno ustawienie dla całej Pracowni i dla wyników z ChatGPT (Menu → Zapis plików):
   • „Dysk Google” — pliki w „Pracownia Fotoksiążki/<aplikacja>”;
   • „Dysk Google i Synology” albo „Synology” — pliki w „Pracownia Fotoksiążki/Synology/Gemini/<aplikacja>”
     (wyniki z ChatGPT: „…/Synology/ChatGPT/<aplikacja>”); ten folder pobiera serwer Synology do Synology Photos.
   Kosz: każdy plik z Pracowni i z ChatGPT idzie sam do kosza Dysku po 14 dniach („Synology”: po 48 godzinach,
   bo kopia jest już na serwerze). Z kosza można go przywrócić przez 30 dni. Nie dotyczy: plików z linkiem na 7 dni,
   kopii do porównania (24 h), plików projektu ChatGPT ani niczego poza folderem „Pracownia Fotoksiążki”. */
function miejsceZapisu() {
  var m = PropertiesService.getScriptProperties().getProperty('miejsce');
  return MIEJSCA[m] ? m : 'dysk';
}
function terminKosza(miejsce, od) { return Number(od) + (miejsce === 'synology' ? GODZINY_TYLKO_NAS * 3600000 : DNI_KOSZ * 86400000); }
function folderNas(zrodlo, podfolder) {
  var p = PropertiesService.getScriptProperties(), nas = folderStaly('folder:' + FOLDER_NAS, folder(), FOLDER_NAS);
  var z = nas ? folderStaly('folder:' + FOLDER_NAS + '/' + zrodlo, nas, zrodlo) : null, pod = podfolderOk(podfolder);
  if (!z) return null;
  return pod ? znajdz(p, 'folder:' + FOLDER_NAS + '/' + zrodlo + '/' + pod, z, pod) : z;
}
/* Foldery stałe (od wersji 9): „Porównaj AI”, „Synology”, „Synology/Gemini”, „Synology/ChatGPT” w „Pracownia Fotoksiążki”.
   Serwer Synology pobiera je zadaniami Cloud Sync, więc to muszą być zawsze TE SAME foldery: skrypt zakłada brakujący
   tylko raz (a gdy folder o tej nazwie już jest — np. założony ręcznie — bierze istniejący, najstarszy), potem używa
   zapamiętanego. Nigdy ich nie usuwa i nie zakłada od nowa — także gdy są puste. Gdyby zniknął (np. w koszu),
   skrypt nie robi nowego, tylko raz wysyła e-mail, żeby przywrócić go z kosza. Usuwana bywa wyłącznie zawartość. */
function folderStaly(klucz, rodzic, nazwa) {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty(klucz);
  if (id) {
    var jest = false;
    try { jest = !DriveApp.getFolderById(id).isTrashed(); } catch (e) { jest = false; }
    if (jest) { if (p.getProperty('brak:' + klucz)) p.deleteProperty('brak:' + klucz); return id; }
    if (!p.getProperty('brak:' + klucz)) {
      p.setProperty('brak:' + klucz, String(Date.now()));
      try {
        mailAktualizacji('Pracownia: brak folderu „' + nazwa + '” na Dysku',
          'Folder „' + NAZWA_FOLDERU + '/' + klucz.replace(/^folder:/, '') + '” zniknął z Dysku Google (np. trafił do kosza). Skrypt NIE zakłada nowego, ' +
          'żeby serwer Synology dalej pobierał ten sam folder. Przywróć go z kosza Dysku (Kosz → Przywróć) — dalej wszystko zadziała samo.' +
          '\nDo tego czasu pliki z Pracowni zapisują się w zwykłych folderach aplikacji.');
      } catch (e2) {}
    }
    return null;
  }
  var gdzie = DriveApp.getFolderById(rodzic), it = gdzie.getFoldersByName(nazwa), wybrany = null;
  while (it.hasNext()) {
    var f = it.next();
    if (f.isTrashed()) continue;
    if (!wybrany || f.getDateCreated() < wybrany.getDateCreated()) wybrany = f;
  }
  var fid = wybrany ? wybrany.getId() : gdzie.createFolder(nazwa).getId();
  p.setProperty(klucz, fid);
  return fid;
}
function folderyStale() {
  var glowny = folder(), por = folderStaly('folder:' + FOLDER_POR, glowny, FOLDER_POR), nas = folderStaly('folder:' + FOLDER_NAS, glowny, FOLDER_NAS);
  var gem = nas ? folderStaly('folder:' + FOLDER_NAS + '/Gemini', nas, 'Gemini') : null, gpt = nas ? folderStaly('folder:' + FOLDER_NAS + '/ChatGPT', nas, 'ChatGPT') : null;
  return { porownaj: por, synology: nas, gemini: gem, chatgpt: gpt };
}
/* Nigdy nie usuwamy samych folderów stałych ani głównego (bezpiecznik dla wszystkich usuwań). */
function folderChroniony(id) {
  var p = PropertiesService.getScriptProperties();
  return ['folder', 'folder:' + FOLDER_POR, 'folder:' + FOLDER_NAS, 'folder:' + FOLDER_NAS + '/Gemini', 'folder:' + FOLDER_NAS + '/ChatGPT', 'folder:' + FOLDER_GPT]
    .some(function (k) { return p.getProperty(k) === id; });
}
function sciezkaZapisu(podfolder) {
  if (miejsceZapisu() === 'dysk') return sciezka(podfolder);
  var pod = podfolderOk(podfolder);
  return NAZWA_FOLDERU + '/' + FOLDER_NAS + '/Gemini' + (pod ? '/' + pod : '');
}
function sciezkaWyb(prov) {
  return miejsceZapisu() === 'dysk' ? NAZWA_FOLDERU + '/Odbitki/' + FOLDER_POR_WYB : NAZWA_FOLDERU + '/' + FOLDER_NAS + '/' + (DOSTAWCY_POR[prov] || 'Gemini') + '/' + FOLDER_POR_WYB;
}
function ustawMiejsce(z) {
  var m = String(z.miejsce || '');
  if (!MIEJSCA[m]) return { ok: false, error: 'nieznane miejsce zapisu' };
  var p = PropertiesService.getScriptProperties(), bylo = miejsceZapisu();
  p.setProperty('miejsce', m);
  folderyStale();
  if (m !== bylo) { p.deleteProperty('koszOst'); try { porzadekZapisu(true); } catch (e) { Logger.log('Porządek zapisu: ' + e.message); } }
  return { ok: true, miejsce: m, opis: MIEJSCA[m], dniKosz: DNI_KOSZ, godzinyNas: GODZINY_TYLKO_NAS,
           folderNas: m === 'dysk' ? '' : NAZWA_FOLDERU + '/' + FOLDER_NAS };
}
/* Co kilka godzin (z wyzwalacza sprzątania i z codziennej aktualizacji): wyniki ChatGPT na miejsce wybrane w ustawieniu,
   pliki starsze niż termin — do kosza. Dysk pytany kilkoma zapytaniami naraz (foldery po 25). */
function porzadekZapisu(wymus) {
  var p = PropertiesService.getScriptProperties(), teraz = Date.now(), ost = Number(p.getProperty('koszOst')) || 0;
  if (!wymus && teraz - ost < 6 * 3600000) return 'świeże';
  p.setProperty('koszOst', String(teraz));
  try { folderyStale(); } catch (eS) { Logger.log('Foldery stałe: ' + eS.message); }
  var glowny = folder(), m = miejsceZapisu(), pomin = {};
  [FOLDER_POR, FOLDER_24H, 'Na 24 godziny', FOLDER_GPT].forEach(function (n) { pomin[n] = true; });
  var foldery = [{ id: glowny, gpt: null }], i = 0;
  while (i < foldery.length && foldery.length < 500) {
    var partia = foldery.slice(i, i + 25); i += partia.length;
    porListaDysku('(' + partia.map(function (f) { return "'" + f.id + "' in parents"; }).join(' or ') + ") and mimeType = 'application/vnd.google-apps.folder' and trashed = false", 'id,name,parents')
      .forEach(function (d) {
        var o = partia.filter(function (x) { return (d.parents || []).indexOf(x.id) >= 0; })[0];
        if (!o || (o.id === glowny && pomin[d.name])) return;
        /* gpt: podfolder w „ChatGPT” (np. „Odbitki”), '' = sam folder „ChatGPT”; null = poza wynikami ChatGPT */
        foldery.push({ id: d.id, gpt: o.id === glowny ? (d.name === 'ChatGPT' ? '' : null) : (o.gpt === '' ? d.name : o.gpt) });
      });
  }
  var doKosza = [], przeniesione = 0;
  for (var j = 0; j < foldery.length; j += 25) {
    var grupa = foldery.slice(j, j + 25);
    porListaDysku('(' + grupa.map(function (f) { return "'" + f.id + "' in parents"; }).join(' or ') + ") and mimeType != 'application/vnd.google-apps.folder' and trashed = false",
                  'id,name,createdTime,parents,properties').forEach(function (f) {
      var w = f.properties || {}, gdzie = grupa.filter(function (x) { return (f.parents || []).indexOf(x.id) >= 0; })[0];
      if (!gdzie || w.pracownia24 || w.pracowniaPor) return;
      var utw = Date.parse(f.createdTime) || teraz;
      if (gdzie.gpt !== null && m !== 'dysk') {   // wynik z ChatGPT → do „Synology/ChatGPT/<aplikacja>”
        var cel = folderNas('ChatGPT', gdzie.gpt);
        if (!cel) return;
        var r = dysk('patch', DRIVE_API + '/' + encodeURIComponent(f.id) + '?addParents=' + encodeURIComponent(cel) +
          '&removeParents=' + encodeURIComponent((f.parents || []).join(',')) + '&fields=id', { properties: { pracowniaKosz: String(terminKosza(m, Math.max(utw, teraz))), pracowniaMiejsce: m } });
        if (r.getResponseCode() === 200) przeniesione++;
        return;
      }
      var termin = Number(w.pracowniaKosz) || terminKosza('dysk', utw);
      if (teraz < termin) return;
      var t = dysk('patch', DRIVE_API + '/' + encodeURIComponent(f.id) + '?fields=id', { trashed: true });
      if (t.getResponseCode() === 200) doKosza.push(f.name);
      else Logger.log('Kosz: nie przeniosłem „' + f.name + '” (' + t.getResponseCode() + ')');
    });
  }
  if (doKosza.length) {
    var n = doKosza.length, slowo = n === 1 ? 'plik' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? 'pliki' : 'plików';
    mailAktualizacji('Pracownia: ' + n + ' ' + slowo + ' w koszu Dysku (po 2 tygodniach)',
      'Zgodnie z ustawieniem Pracowni do kosza Dysku Google trafiły pliki starsze niż ' + DNI_KOSZ + ' dni' + (m === 'synology' ? ' (przy zapisie „Synology” — po ' + GODZINY_TYLKO_NAS + ' godzinach)' : '') + ':\n• ' +
      doKosza.slice(0, 40).join('\n• ') + (n > 40 ? '\n• … i ' + (n - 40) + ' więcej' : '') +
      '\n\nZ kosza możesz je przywrócić przez 30 dni (Dysk Google → Kosz). ' + (m === 'dysk' ? 'Kopie na Synology powstają tylko przy ustawieniu „Dysk Google i Synology” albo „Synology”.' : 'Kopie na Synology zostają.'));
  }
  return { foldery: foldery.length, doKosza: doKosza.length, przeniesione: przeniesione };
}

/* ===================== Pliki dla projektu ChatGPT (od wersji 8) =====================
   Folder „Pracownia Fotoksiążki/ChatGPT – pliki projektu” na Dysku: instrukcje i pomocnik z GitHuba (chatgpt/)
   oraz kod źródłowy każdej aplikacji wyjęty z pracownia.js. Skrypt odświeża je sam raz na dobę (o 4:00 albo przy
   pierwszym użyciu Pracowni po dobie). Pliki zachowują ten sam identyfikator na Dysku, więc podpięte w projekcie
   ChatGPT zawsze mają najnowszą treść. Wiadomość e-mail tylko wtedy, gdy coś się zmieniło. */
var FOLDER_GPT = 'ChatGPT – pliki projektu';
var GITHUB_REPO = 'https://raw.githubusercontent.com/karolmla/pracownia-kod/main/';
function kopieChatGPT(zTriggera) {
  var p = PropertiesService.getScriptProperties(), teraz = Date.now(), ost = Number(p.getProperty('gptKopie')) || 0;
  if (!zTriggera && teraz - ost < 20 * 3600000) return 'świeże';
  p.setProperty('gptKopie', String(teraz));
  try {
    var pobierz = function (sciezka) {
      var r = UrlFetchApp.fetch(GITHUB_REPO + sciezka + '?t=' + teraz, { muteHttpExceptions: true, followRedirects: true });
      if (r.getResponseCode() !== 200) throw new Error('GitHub nie podał pliku ' + sciezka + ' (' + r.getResponseCode() + ')');
      return r.getContentText('UTF-8');
    };
    var lista = JSON.parse(pobierz('chatgpt/pliki.json')), cel = znajdz(p, 'folder:' + FOLDER_GPT, folder(), FOLDER_GPT), zmienione = [], kod = null;
    (lista.pliki || []).forEach(function (f) {
      var tresc = pobierz(f.sciezka);
      if (f.sha256 && sha256(tresc) !== f.sha256) throw new Error('suma kontrolna pliku ' + f.nazwa + ' się nie zgadza');
      if (zapiszGpt(p, cel, f.nazwa, tresc, f.typ)) zmienione.push(f.nazwa);
    });
    (lista.zrodla || []).forEach(function (z) {
      if (kod === null) kod = pobierz('pracownia.js').split('\n');
      var poczatek = '"' + z.klucz + '": ', linia = kod.filter(function (l) { return l.indexOf(poczatek) === 0; })[0];
      if (!linia) { Logger.log('ChatGPT — brak aplikacji ' + z.klucz + ' w pracownia.js'); return; }
      var html = JSON.parse(linia.slice(poczatek.length).replace(/,\s*$/, ''));
      if (zapiszGpt(p, cel, z.nazwa, html, 'text/plain')) zmienione.push(z.nazwa);
    });
    if (zmienione.length) {
      mailAktualizacji('Pracownia: pliki dla ChatGPT zaktualizowane',
        'W folderze „' + NAZWA_FOLDERU + '/' + FOLDER_GPT + '” na Dysku Google są nowe wersje:\n• ' + zmienione.join('\n• ') +
        '\n\nJeśli te pliki są podpięte w projekcie „Pracownia – ChatGPT”, ChatGPT od razu widzi nową treść — niczego nie musisz robić.' +
        '\nFolder: https://drive.google.com/drive/folders/' + cel);
    }
    return zmienione.length ? 'zmienione: ' + zmienione.join(', ') : 'bez zmian';
  } catch (e) {
    Logger.log('Pliki dla ChatGPT: ' + ((e && e.message) || e));
    return 'błąd: ' + ((e && e.message) || e);
  }
}
/* Zapis jednego pliku: ten sam plik na Dysku (aktualizacja treści), nowy tylko za pierwszym razem. true = treść się zmieniła. */
function zapiszGpt(p, cel, nazwa, tresc, typ) {
  var klucz = 'gpt:' + nazwa, zapis = JSON.parse(p.getProperty(klucz) || '{}'), sumka = sha256(tresc), plik = null;
  if (zapis.id) { try { plik = DriveApp.getFileById(zapis.id); if (plik.isTrashed()) plik = null; } catch (e) { plik = null; } }
  if (!plik) {   // plik o tej nazwie już jest w folderze (np. wgrany ręcznie) — ten sam, bez dubla
    var it = DriveApp.getFolderById(cel).getFilesByName(nazwa);
    while (it.hasNext() && !plik) { var f = it.next(); if (!f.isTrashed()) plik = f; }
    if (plik && plik.getBlob().getDataAsString('UTF-8') === tresc) { p.setProperty(klucz, JSON.stringify({ id: plik.getId(), sha: sumka })); return false; }
  }
  if (plik && zapis.sha === sumka) return false;
  if (plik) plik.setContent(tresc);
  else plik = DriveApp.getFolderById(cel).createFile(nazwa, tresc, typ || 'text/plain');
  p.setProperty(klucz, JSON.stringify({ id: plik.getId(), sha: sumka }));
  return true;
}

function wyzwalaczAktualizacji() {
  if (!AKTUALIZUJ_SAM) return;
  var jest = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'aktualizacja'; });
  if (!jest) ScriptApp.newTrigger('aktualizacja').timeBased().everyDays(1).atHour(4).create();
}

/* ===================== Porównaj AI (od wersji 7) =====================
   Ta sama odbitka zrobiona przez Gemini (A) i przez ChatGPT (B) leży w JEDNYM folderze na Dysku:
   „Pracownia Fotoksiążki/Porównaj AI/<data> – <zdjęcie> – <format>/”. W folderze są: kopia oryginału,
   zlecenie dla ChatGPT (to samo polecenie, które dostało Gemini), wynik A i wynik B. Wynik B można dodać
   w Pracowni przyciskiem albo po prostu zapisać obraz w tym folderze (np. z aplikacji ChatGPT przez
   „Udostępnij → Dysk”) — skrypt sam go zauważy i podpisze jako wynik ChatGPT.
   Każda kopia ma własny termin: 24 godziny od jej utworzenia. Po terminie skrypt nie oddaje jej Pracowni
   (dostęp zablokowany od razu), a przy najbliższym sprawdzeniu (wyzwalacz co 15 minut) usuwa ją z Dysku NA
   STAŁE, bez kosza. Skrypt usuwa tylko foldery i pliki z własnym znacznikiem („pracowniaPor”). Wybrany wynik
   idzie jako KOPIA do „Pracownia Fotoksiążki/Odbitki/Wybrane z Porównaj AI” i tam zostaje.
   Format rekordu: comparison-v1 (opis w repozytorium: porownaj/comparison-v1.md). */

function porFolder() { return folderStaly('folder:' + FOLDER_POR, folder(), FOLDER_POR); }
function porFolderWyb(prov) {
  var nas = miejsceZapisu() !== 'dysk' ? folderNas(DOSTAWCY_POR[prov] || 'Gemini', FOLDER_POR_WYB) : null;
  if (nas) return nas;
  return znajdz(PropertiesService.getScriptProperties(), 'folder:Odbitki/' + FOLDER_POR_WYB, folder('Odbitki'), FOLDER_POR_WYB);
}
function porIso(ms) { return new Date(Number(ms)).toISOString(); }
function porHex64(s) { return typeof s === 'string' && /^[0-9a-f]{64}$/.test(s); }
function porNazwa(s, ile) {
  s = String(s || '').replace(/[\u0000-\u001f\\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s.slice(0, ile || 80) || 'zdjęcie';
}

/* Kanoniczny JSON (do settings_hash): klucze po normalizacji NFC posortowane, bez spacji, napisy w NFC. */
function porKanon(v) {
  if (v === null) return 'null';
  if (typeof v === 'string') return JSON.stringify(v.normalize('NFC'));
  if (typeof v === 'number') { if (!isFinite(v)) throw new Error('wymagania zawierają nieprawidłową liczbę'); return JSON.stringify(v); }
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (Array.isArray(v)) return '[' + v.map(porKanon).join(',') + ']';
  if (typeof v === 'object') {
    var k = Object.keys(v).map(function (x) { return [x.normalize('NFC'), x]; }).sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
    return '{' + k.map(function (x) { return JSON.stringify(x[0]) + ':' + porKanon(v[x[1]]); }).join(',') + '}';
  }
  throw new Error('wymagania zawierają niedozwoloną wartość');
}
/* settings_hash opisuje wymagania BEZ nazwy producenta modelu — takie klucze są odrzucane. */
var POR_ZAKAZANE = /^(provider|dostawca|producent|model|model_?name|nazwa_?modelu|vendor|engine|silnik)$/i;
function porSprawdzWymagania(v, glebokosc) {
  if ((glebokosc || 0) > 8) throw new Error('wymagania są zbyt zagnieżdżone');
  if (v && typeof v === 'object') Object.keys(v).forEach(function (k) {
    if (POR_ZAKAZANE.test(k)) throw new Error('wymagania nie mogą zawierać pola „' + k + '” (settings_hash jest bez nazwy producenta modelu)');
    porSprawdzWymagania(v[k], (glebokosc || 0) + 1);
  });
}
function porIdz(src, setHash) { return 'cmp-' + sha256(src + ':' + setHash).slice(0, 24); }

/* Lista plików z Dysku (z kolejnymi stronami). */
function porListaDysku(q, pola) {
  var lista = [], token = '', strony = 0;
  do {
    var r = dysk('get', DRIVE_API + '?q=' + encodeURIComponent(q) + '&spaces=drive&pageSize=200&fields=' + encodeURIComponent('nextPageToken,files(' + pola + ')') +
                        (token ? '&pageToken=' + encodeURIComponent(token) : ''));
    if (r.getResponseCode() !== 200) throw new Error('Dysk nie podał listy plików (' + r.getResponseCode() + ') ' + r.getContentText().slice(0, 160));
    var j = JSON.parse(r.getContentText());
    (j.files || []).forEach(function (f) { lista.push(f); });
    token = j.nextPageToken || '';
  } while (token && ++strony < 20);
  return lista;
}
function porKatalogi() {
  return porListaDysku("properties has { key='pracowniaPor' and value='k' } and trashed=false", POLA_KAT);
}
function porKatalog(cid) {
  var l = porListaDysku("properties has { key='porId' and value='" + cid + "' } and properties has { key='pracowniaPor' and value='k' } and trashed=false", POLA_KAT);
  return l[0] || null;
}
function porDzieci(ids) {
  var wynikL = [];
  for (var i = 0; i < ids.length; i += 25) {
    var q = '(' + ids.slice(i, i + 25).map(function (id) { return "'" + id + "' in parents"; }).join(' or ') + ') and trashed=false';
    wynikL = wynikL.concat(porListaDysku(q, POLA_POR));
  }
  return wynikL;
}
function porUsunPlik(id) {
  if (folderChroniony(id)) throw new Error('to folder stały Pracowni — skrypt go nie usuwa');
  var r = dysk('delete', DRIVE_API + '/' + encodeURIComponent(id));
  var kod = r.getResponseCode();
  if (kod !== 204 && kod !== 200 && kod !== 404) throw new Error('Dysk nie usunął pliku (' + kod + ') ' + r.getContentText().slice(0, 160));
}
/* SHA-256 pliku: z Dysku (sha256Checksum), a gdy go nie ma — liczy skrypt (plik do 45 MB). */
function porSha(f) {
  if (porHex64(f.sha256Checksum)) return f.sha256Checksum;
  if (Number(f.size) > MAKS_POR) throw new Error('plik jest większy niż ' + Math.round(MAKS_POR / 1048576) + ' MB');
  var r = dysk('get', DRIVE_API + '/' + encodeURIComponent(f.id) + '?alt=media');
  if (r.getResponseCode() !== 200) throw new Error('Dysk nie oddał pliku do sprawdzenia (' + r.getResponseCode() + ')');
  return hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, r.getContent()));
}
function zmianaPor() { PropertiesService.getScriptProperties().setProperty('porZmiana', String(Date.now())); }
function terminPor(ms, nadpisz) {
  var p = PropertiesService.getScriptProperties(), bylo = Number(p.getProperty('terminPor')) || 0;
  if (!ms) { if (nadpisz) p.deleteProperty('terminPor'); return; }
  if (nadpisz || !bylo || ms < bylo) p.setProperty('terminPor', String(ms));
}
function porZadanie(k) { try { var d = JSON.parse(k.description || '{}'); return d && d.typ === 'zlecenie' ? d : {}; } catch (e) { return {}; } }

/* Rekord comparison-v1 jednego wyniku. */
function porRekord(f, k) {
  var w = f.properties || {}, kw = (k && k.properties) || {};
  return {
    schema_version: 1, comparison_id: w.porId, source_sha256: kw.porSrc || '', settings_hash: kw.porSet || '',
    variant_id: w.porProv + '-' + String(w.porSha).slice(0, 16), provider: w.porProv,
    created_at: porIso(w.porUtw), expires_at: porIso(w.porDo), asset_ref: 'drive:' + f.id, asset_sha256: w.porSha,
    mime_type: w.porMime || f.mimeType, width: Number(w.porW) || 0, height: Number(w.porH) || 0,
    nazwa: f.name, rozmiar: Number(f.size) || 0
  };
}

/* Plik wrzucony do folderu porównania ręcznie (bez znacznika): obraz = wynik ChatGPT, reszta = śmieć z terminem.
   Termin liczy się od chwili, w której plik pojawił się na Dysku (createdTime). */
function porRejestruj(f, k, rodzenstwo) {
  var kw = k.properties || {}, teraz = Date.now(), utw = Date.parse(f.createdTime) || teraz, doKiedy = utw + GODZINY_POR * 3600000;
  var obraz = /^image\/(png|jpeg|jpg|webp|gif|bmp|heic|heif|avif)$/i.test(f.mimeType || '');
  var znak = { pracowniaPor: 'x', porId: kw.porId, porUtw: String(utw), porDo: String(doKiedy) };
  if (obraz && Number(f.size) <= MAKS_POR && teraz < doKiedy) {
    var sha = porSha(f);
    var dubel = sha === kw.porSrc || rodzenstwo.some(function (g) { var w = g.properties || {}; return g.id !== f.id && w.porSha === sha && (w.pracowniaPor === 'w' || w.pracowniaPor === 'o'); });
    if (!dubel) {
      var md = f.imageMediaMetadata || {};
      znak = { pracowniaPor: 'w', porId: kw.porId, porProv: 'chatgpt', porSha: sha, porUtw: String(utw), porDo: String(doKiedy),
               porW: String(md.width || 0), porH: String(md.height || 0), porMime: String(f.mimeType || '').replace('image/jpg', 'image/jpeg'), porOk: '1', porRecznie: '1' };
      var nowa = /^B – ChatGPT – /.test(f.name) ? f.name : 'B – ChatGPT – ' + porNazwa(f.name, 120);
      var r = dysk('patch', DRIVE_API + '/' + encodeURIComponent(f.id) + '?fields=' + encodeURIComponent(POLA_POR), { name: nowa, properties: znak });
      if (r.getResponseCode() !== 200) throw new Error('Dysk nie podpisał wyniku ChatGPT (' + r.getResponseCode() + ')');
      terminPor(doKiedy, false); zmianaPor();
      return JSON.parse(r.getContentText());
    }
  }
  wlasciwosci(f.id, znak);
  f.properties = znak;
  terminPor(doKiedy, false);
  return f;
}

/* Opis jednego porównania dla Pracowni (tylko kopie, którym nie minął termin). */
function porOpis(k, dzieci, teraz) {
  var kw = k.properties || {}, zad = porZadanie(k), out = {
    comparison_id: kw.porId, source_sha256: kw.porSrc, settings_hash: kw.porSet, folderId: k.id, link: k.webViewLink || ('https://drive.google.com/drive/folders/' + k.id),
    nazwa: zad.nazwa || k.name, format: zad.format || '', settings: zad.settings || null, utworzono: porIso(kw.porUtw), wygasa: porIso(kw.porDo),
    wybrano: kw.porWyb || '', oryginal: null, warianty: []
  };
  dzieci.forEach(function (f) {
    var w = f.properties || {};
    if (!(Number(w.porDo) > teraz)) return;
    if (w.pracowniaPor === 'o') out.oryginal = { id: f.id, nazwa: f.name, mime: f.mimeType, rozmiar: Number(f.size) || 0, sha256: w.porSha, wygasa: porIso(w.porDo) };
    else if (w.pracowniaPor === 'w' && w.porOk === '1') { var rek = porRekord(f, k); rek.link = linkPodgladu(f); out.warianty.push(rek); }
  });
  out.warianty.sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });
  return out;
}

/* Nowe porównanie: folder + zlecenie dla ChatGPT. To samo zdjęcie i te same wymagania = to samo porównanie. */
function porNowe(z) {
  var c = z.porownanie || {}, src = String(c.source_sha256 || ''), set = c.settings;
  if (!porHex64(src)) return { ok: false, error: 'brak source_sha256 (SHA-256 oryginału)' };
  if (!set || typeof set !== 'object' || Array.isArray(set)) return { ok: false, error: 'brak wymagań obróbki (settings)' };
  porSprawdzWymagania(set);
  var kanon = porKanon(set);
  if (kanon.length > 20000) return { ok: false, error: 'wymagania są za długie' };
  var setHash = sha256(kanon), cid = porIdz(src, setHash);
  if (c.settings_hash && c.settings_hash !== setHash) return { ok: false, error: 'settings_hash nie zgadza się z wymaganiami' };
  if (c.comparison_id && c.comparison_id !== cid) return { ok: false, error: 'comparison_id nie zgadza się z oryginałem i wymaganiami' };
  var teraz = Date.now(), k = porKatalog(cid);
  if (k) return { ok: true, istnialo: true, porownanie: porOpis(k, porDzieci([k.id]), teraz) };
  wyzwalacz24();   // sprzątanie co 15 minut musi działać, zanim powstanie pierwsza kopia
  var folderPor = porFolder();
  if (!folderPor) return { ok: false, error: 'folder „Porównaj AI” zniknął z Dysku (pewnie jest w koszu) — przywróć go z kosza, skrypt nie zakłada nowego' };
  var doKiedy = teraz + GODZINY_POR * 3600000, nazwa = porNazwa(c.nazwa, 60), format = porNazwa(c.format || '', 30);
  var zad = { schema_version: 1, typ: 'zlecenie', comparison_id: cid, source_sha256: src, settings_hash: setHash, settings: set,
              nazwa: nazwa, format: c.format ? format : '', created_at: porIso(teraz), expires_at: porIso(doKiedy) };
  var r = dysk('post', DRIVE_API + '?fields=' + encodeURIComponent(POLA_KAT), {
    name: Utilities.formatDate(new Date(teraz), 'Europe/Warsaw', 'dd.MM.yyyy HH.mm') + ' – ' + nazwa + (c.format ? ' – ' + format : ''),
    mimeType: 'application/vnd.google-apps.folder', parents: [folderPor], description: JSON.stringify(zad),
    properties: { pracowniaPor: 'k', porId: cid, porSrc: src, porSet: setHash, porUtw: String(teraz), porDo: String(doKiedy) }
  });
  if (r.getResponseCode() !== 200) return { ok: false, error: 'Dysk nie utworzył folderu porównania (' + r.getResponseCode() + ')' };
  k = JSON.parse(r.getContentText());
  var plik = DriveApp.getFolderById(k.id).createFile('1 – zlecenie dla ChatGPT.txt', porZlecenieTxt(zad, doKiedy), 'text/plain');
  wlasciwosci(plik.getId(), { pracowniaPor: 'z', porId: cid, porUtw: String(teraz), porDo: String(doKiedy) });
  PropertiesService.getScriptProperties().setProperty('porZapis', String(teraz));
  terminPor(doKiedy, false); zmianaPor();
  return { ok: true, porownanie: porOpis(k, [], teraz) };
}

/* Nazwa pliku z wynikiem ChatGPT: po numerze cmp-… skrypt znajdzie go nawet zapisany poza folderem porównania. */
function porNazwaWyniku(nazwa, cid) {
  return 'B – ChatGPT – ' + porNazwa(String(nazwa || '').replace(/\.(jpe?g|png|webp|heic|heif|gif|bmp|tiff?)$/i, ''), 90) + ' – ' + cid + '.png';
}
function porZlecenieTxt(zad, doKiedy) {
  var s = zad.settings || {}, pol = typeof s.polecenie === 'string' ? s.polecenie : JSON.stringify(s, null, 2);
  return 'ZLECENIE DLA CHATGPT — Porównaj AI (Pracownia Fotoksiążki)\n' +
    'Zdjęcie: ' + zad.nazwa + (zad.format ? ' · format: ' + zad.format : '') + '\n\n' +
    'Najprościej: w ChatGPT otwórz projekt „Pracownia – ChatGPT” i napisz: Zrób zlecenia\n' +
    '(ChatGPT sam znajdzie to zlecenie na Dysku, zrobi obraz i zapisze go tutaj).\n\n' +
    'Ręcznie:\n' +
    '1. Dołącz w ChatGPT plik „0 – oryginał – …” z tego folderu (albo to samo zdjęcie z telefonu).\n' +
    '2. Wykonaj polecenie poniżej (to samo, które dostało Gemini) i oddaj JEDEN obraz.\n' +
    '3. Zapisz obraz w TYM folderze na Dysku Google albo dodaj go w Pracowni przyciskiem „Dodaj wynik ChatGPT”.\n' +
    '   Pracownia sama ułoży go obok wyniku Gemini.\n\n' +
    'Nazwa pliku z wynikiem: ' + porNazwaWyniku(zad.nazwa, zad.comparison_id) + '\n' +
    '(z tą nazwą wynik znajdzie się sam, nawet zapisany w innym miejscu na Dysku).\n\n' +
    'Wszystko w tym folderze zniknie samo: ' + kiedyPL(doKiedy) + ' (24 godziny od utworzenia porównania).\n' +
    'Wybrany wynik zostaje w projekcie Odbitek i w folderze „Odbitki/Wybrane z Porównaj AI”.\n\n' +
    '==== POLECENIE ====\n' + pol + '\n==== KONIEC POLECENIA ====\n\n' +
    'Dane techniczne (comparison-v1, nie zmieniaj):\n' + JSON.stringify(zad) + '\n';
}

/* Wynik ChatGPT zapisany poza folderem porównania (np. w „Moim dysku”): rozpoznany po numerze cmp-… w nazwie
   albo po nazwie „B – ChatGPT – <to samo zdjęcie>” (gdy pasuje do jednego zlecenia) i przenoszony do właściwego folderu.
   Dysk jest pytany tylko wtedy, gdy jakieś porównanie wciąż czeka na wynik ChatGPT. */
function porRdzen(s) {
  return String(s || '').replace(/\.(jpe?g|png|webp|heic|heif|gif|bmp|tiff?)$/i, '').replace(/[\u0000-\u001f\\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}
function porZablakane(katalogi, dzieci, teraz) {
  var czeka = katalogi.filter(function (k) {
    if (!(Number((k.properties || {}).porDo) > teraz)) return false;
    return !dzieci.some(function (f) {
      var w = f.properties || {};
      return (f.parents || []).indexOf(k.id) >= 0 && (w.porProv === 'chatgpt' || (!w.pracowniaPor && /^image\//i.test(f.mimeType || '')));
    });
  });
  if (!czeka.length) return 0;
  var od = new Date(teraz - (GODZINY_POR + 1) * 3600000).toISOString(), ile = 0;
  var pliki = porListaDysku("name contains 'ChatGPT' and mimeType contains 'image/' and trashed=false and createdTime > '" + od + "'", POLA_POR);
  pliki.forEach(function (f) {
    if ((f.properties || {}).pracowniaPor) return;
    var m = /cmp-[0-9a-f]{24}/.exec(f.name || ''), k = null;
    if (m) k = czeka.filter(function (x) { return (x.properties || {}).porId === m[0]; })[0] || null;
    else if (/^B – ChatGPT – /.test(f.name || '')) {
      var rdzen = porRdzen(f.name.replace(/^B – ChatGPT – /, '')), pasuja = czeka.filter(function (x) { return porRdzen(porZadanie(x).nazwa) === rdzen; });
      if (pasuja.length === 1) k = pasuja[0];
    }
    if (!k || (f.parents || []).indexOf(k.id) >= 0) return;
    if (!(Date.parse(f.createdTime) >= Number((k.properties || {}).porUtw) - 60000)) return;   // starszy niż zlecenie — nie ten wynik
    var r = dysk('patch', DRIVE_API + '/' + encodeURIComponent(f.id) + '?addParents=' + encodeURIComponent(k.id) +
                 '&removeParents=' + encodeURIComponent((f.parents || []).join(',')) + '&fields=' + encodeURIComponent(POLA_POR), {});
    if (r.getResponseCode() !== 200) { Logger.log('Porównaj AI — nie przeniosłem „' + f.name + '” (' + r.getResponseCode() + ')'); return; }
    dzieci.push(JSON.parse(r.getContentText()));
    czeka = czeka.filter(function (x) { return x !== k; });
    ile++;
  });
  if (ile) zmianaPor();
  return ile;
}

/* Początek wysyłki pliku porównania (wołane z start). Duplikat = ten sam plik od tego samego dostawcy. */
function porStart(z, rozmiar) {
  var p = z.por || {}, cid = String(p.comparison_id || ''), rola = String(p.rola || ''), sha = String(p.asset_sha256 || '');
  if (!/^cmp-[0-9a-f]{24}$/.test(cid)) return { ok: false, error: 'nieprawidłowy comparison_id' };
  if (rozmiar > MAKS_POR) return { ok: false, error: 'plik jest większy niż ' + Math.round(MAKS_POR / 1048576) + ' MB' };
  if (!porHex64(sha)) return { ok: false, error: 'brak sumy SHA-256 pliku' };
  var k = porKatalog(cid), teraz = Date.now(), pw = PropertiesService.getScriptProperties();
  if (rola === 'wybrany') {
    var prov0 = String(p.provider || '');
    if (!DOSTAWCY_POR[prov0]) return { ok: false, error: 'nieznany dostawca' };
    var cel = porFolderWyb(prov0), mWyb = miejsceZapisu();
    var juz = porListaDysku("'" + cel + "' in parents and properties has { key='porSha' and value='" + sha + "' } and trashed=false", POLA_POR);
    if (juz.length) return { ok: true, duplikat: true, gotowe: true, wybrany: { id: juz[0].id, link: linkPodgladu(juz[0]), sha256: sha, folder: sciezkaWyb(prov0) } };
    return { ok: true, folder: cel, nazwa: porNazwa(p.nazwa, 150),
             wlasciwosci: { pracowniaWyb: '1', porId: cid, porProv: prov0, porSha: sha, porMime: String(p.mime_type || z.typ || ''),
                            pracowniaKosz: String(terminKosza(mWyb, teraz)), pracowniaMiejsce: mWyb } };
  }
  if (!k) return { ok: false, error: 'nie ma takiego porównania na Dysku (mogło już wygasnąć po 24 godzinach)' };
  var kw = k.properties || {}, dzieci = porDzieci([k.id]);
  if (rola === 'oryginal') {
    if (sha !== kw.porSrc) return { ok: false, error: 'to nie jest oryginał tego porównania (inna suma SHA-256)' };
    if (!(Number(kw.porDo) > teraz)) return { ok: false, error: 'to porównanie już wygasło' };
    var o = dzieci.filter(function (f) { return (f.properties || {}).pracowniaPor === 'o'; })[0];
    if (o) return { ok: true, duplikat: true, gotowe: true, oryginal: { id: o.id, sha256: sha } };
    pw.setProperty('porZapis', String(teraz));
    return { ok: true, folder: k.id, nazwa: '0 – oryginał – ' + porNazwa(p.nazwa, 120),
             wlasciwosci: { pracowniaPor: 'o', porId: cid, porSha: sha, porUtw: String(teraz), porDo: String(kw.porDo) } };
  }
  if (rola !== 'wynik') return { ok: false, error: 'nieznana rola pliku' };
  var prov = String(p.provider || ''), mime = String(p.mime_type || '').toLowerCase().replace('image/jpg', 'image/jpeg');
  var w = Math.round(Number(p.width) || 0), h = Math.round(Number(p.height) || 0);
  if (!DOSTAWCY_POR[prov]) return { ok: false, error: 'provider musi być „gemini” albo „chatgpt”' };
  if (!/^image\/(png|jpeg|webp)$/.test(mime)) return { ok: false, error: 'wynik musi być obrazem PNG, JPEG albo WebP' };
  if (!(w > 0 && h > 0 && w <= 30000 && h <= 30000)) return { ok: false, error: 'nieprawidłowe wymiary obrazu' };
  if (sha === kw.porSrc) return { ok: false, error: 'to jest sam oryginał, a nie wynik obróbki' };
  var dubel = dzieci.filter(function (f) { var x = f.properties || {}; return x.pracowniaPor === 'w' && x.porProv === prov && x.porSha === sha && Number(x.porDo) > teraz; })[0];
  if (dubel) return { ok: true, duplikat: true, gotowe: true, wariant: porRekord(dubel, k) };
  var doKiedy = teraz + GODZINY_POR * 3600000;
  pw.setProperty('porZapis', String(teraz));
  terminPor(doKiedy, false);
  return { ok: true, folder: k.id, nazwa: (prov === 'gemini' ? 'A – Gemini – ' : 'B – ChatGPT – ') + porNazwa(p.nazwa, 120),
           wlasciwosci: { pracowniaPor: 'w', porId: cid, porProv: prov, porSha: sha, porUtw: String(teraz), porDo: String(doKiedy),
                          porW: String(w), porH: String(h), porMime: mime } };
}

/* Plik dotarł na Dysk: sprawdzenie sumy SHA-256 (integralność). Zła suma = plik usunięty, Pracownia dostaje błąd. */
function porKoniec(f) {
  var w = f.properties || {};
  if (!w.porSha) { f = plikPor(f.id) || f; w = f.properties || {}; }
  var sha = porSha(f);
  if (sha !== w.porSha) {
    try { porUsunPlik(f.id); } catch (e) {}
    return { ok: false, error: 'plik dotarł na Dysk uszkodzony (suma SHA-256 się nie zgadza) — wyślij go jeszcze raz' };
  }
  if (w.pracowniaWyb === '1') {
    porOznaczWybor(w.porId, w.porProv);
    return { ok: true, gotowe: true, por: true, wybrany: { id: f.id, link: linkPodgladu(f), sha256: sha, folder: NAZWA_FOLDERU + '/Odbitki/' + FOLDER_POR_WYB } };
  }
  wlasciwosci(f.id, { porOk: '1' });
  zmianaPor();
  if (w.pracowniaPor === 'o') return { ok: true, gotowe: true, por: true, oryginal: { id: f.id, sha256: sha } };
  var k = porKatalog(w.porId);
  f.properties.porOk = '1';
  return { ok: true, gotowe: true, por: true, wariant: porRekord(f, k) };
}
function plikPor(id) {
  var r = dysk('get', DRIVE_API + '/' + encodeURIComponent(id) + '?fields=' + encodeURIComponent(POLA_POR));
  return r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : null;
}

/* Lista porównań (Pracownia pyta co 30 s, gdy czeka na wynik). Przy okazji podpisuje wrzucone ręcznie wyniki ChatGPT. */
function porLista(z) {
  try { kopieChatGPT(false); } catch (e) {}
  var teraz = Date.now(), katalogi = porKatalogi(), dzieci = katalogi.length ? porDzieci(katalogi.map(function (k) { return k.id; })) : [];
  var blokada = LockService.getScriptLock(), mam = blokada.tryLock(10000);
  try {
    if (mam) { try { porZablakane(katalogi, dzieci, teraz); } catch (e) { Logger.log('Porównaj AI — szukanie wyników ChatGPT: ' + e.message); } }
    var out = katalogi.map(function (k) {
      var moje = dzieci.filter(function (f) { return (f.parents || []).indexOf(k.id) >= 0; });
      moje = moje.map(function (f) {
        var w = f.properties || {};
        if (!w.pracowniaPor && mam) { try { return porRejestruj(f, k, moje); } catch (e) { Logger.log('Porównaj AI — plik ' + f.name + ': ' + e.message); } }
        if (w.pracowniaPor === 'w' && w.porOk !== '1' && mam && Number(w.porDo) > teraz) {
          try { if (porSha(f) === w.porSha) { wlasciwosci(f.id, { porOk: '1' }); w.porOk = '1'; } else porUsunPlik(f.id); } catch (e) {}
        }
        return f;
      });
      return porOpis(k, moje, teraz);
    }).filter(function (o) { return o.warianty.length || Date.parse(o.wygasa) > teraz; });
    return { ok: true, teraz: teraz, wersja: WERSJA_SKRYPTU, folder: { link: 'https://drive.google.com/drive/folders/' + (porFolder() || '') }, porownania: out };
  } finally { if (mam) blokada.releaseLock(); }
}

/* Jedna część pliku porównania (6 MB). Po terminie — odmowa, nawet jeśli plik jeszcze fizycznie jest na Dysku. */
function porPobierz(z) {
  var f = plikPor(String(z.id || '')), w = (f && f.properties) || {};
  if (!f || (w.pracowniaPor !== 'w' && w.pracowniaPor !== 'o')) return { ok: false, error: 'nie ma takiego pliku porównania', wygaslo: true };
  if (!(Number(w.porDo) > Date.now())) return { ok: false, error: 'ta kopia już wygasła (24 godziny od utworzenia) — jest niedostępna', wygaslo: true };
  var rozmiar = Number(f.size) || 0, od = Math.max(0, Math.floor(Number(z.od) || 0)), ile = Math.min(CZESC_ZDJECIA, Math.max(1, Math.floor(Number(z.ile) || CZESC_ZDJECIA)));
  if (od >= rozmiar) return { ok: true, od: od, rozmiar: rozmiar, dane: '', typ: f.mimeType };
  var r = UrlFetchApp.fetch(DRIVE_API + '/' + encodeURIComponent(f.id) + '?alt=media', {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=' + od + '-' + Math.min(rozmiar - 1, od + ile - 1) }, muteHttpExceptions: true });
  var kod = r.getResponseCode();
  if (kod !== 206 && kod !== 200) return { ok: false, error: 'Dysk nie oddał pliku (' + kod + ')' };
  var b = r.getContent();
  if (kod === 200 && (od > 0 || b.length > ile)) b = b.slice(od, od + ile);
  return { ok: true, od: od, rozmiar: rozmiar, typ: f.mimeType, sha256: w.porSha, dane: Utilities.base64Encode(b) };
}

/* Wybrany wynik: KOPIA do „Odbitki/Wybrane z Porównaj AI” (niezależny plik, nie link), ze sprawdzeniem sumy SHA-256. */
function porZachowaj(z) {
  var f = plikPor(String(z.id || '')), w = (f && f.properties) || {};
  if (!f || w.pracowniaPor !== 'w') return { ok: false, error: 'nie ma takiego wyniku na Dysku' };
  if (!(Number(w.porDo) > Date.now())) return { ok: false, error: 'kopia do porównania już wygasła — Pracownia wyśle wybrany plik ze swojej pamięci', wygaslo: true };
  var mWyb = miejsceZapisu(), cel = porFolderWyb(w.porProv), sciezkaW = sciezkaWyb(w.porProv);
  var juz = porListaDysku("'" + cel + "' in parents and properties has { key='porSha' and value='" + w.porSha + "' } and trashed=false", POLA_POR);
  var kopia = juz[0];
  if (!kopia) {
    var r = dysk('post', DRIVE_API + '/' + encodeURIComponent(f.id) + '/copy?fields=' + encodeURIComponent(POLA_POR), {
      name: porNazwa(z.nazwa || f.name.replace(/^[AB] – (Gemini|ChatGPT) – /, ''), 150), parents: [cel],
      description: 'Wybrany w Porównaj AI (' + (DOSTAWCY_POR[w.porProv] || w.porProv) + '), ' + kiedyPL(Date.now()) + '. comparison_id: ' + w.porId,
      properties: { pracowniaWyb: '1', porId: w.porId, porProv: w.porProv, porSha: w.porSha, porMime: w.porMime || f.mimeType,
                    porW: w.porW || null, porH: w.porH || null, pracowniaPor: null, porUtw: null, porDo: null, porOk: null, porRecznie: null,
                    pracowniaKosz: String(terminKosza(mWyb, Date.now())), pracowniaMiejsce: mWyb }
    });
    if (r.getResponseCode() !== 200) return { ok: false, error: 'Dysk nie skopiował pliku (' + r.getResponseCode() + ')' };
    kopia = JSON.parse(r.getContentText());
    if ((kopia.properties || {}).pracowniaPor) wlasciwosci(kopia.id, { pracowniaPor: null, porUtw: null, porDo: null, porOk: null });
  }
  var sha = porSha(kopia);
  if (sha !== w.porSha) { if (!juz.length) try { porUsunPlik(kopia.id); } catch (e) {} return { ok: false, error: 'kopia na Dysku ma inną sumę SHA-256 — nie zachowano' }; }
  porOznaczWybor(w.porId, w.porProv);
  return { ok: true, wybrany: { id: kopia.id, link: linkPodgladu(kopia), sha256: sha, folder: sciezkaW } };
}

/* Folder porównania pamięta, które wyniki wybrano (do wiadomości o usunięciu), np. „chatgpt” albo „chatgpt,gemini”. */
function porOznaczWybor(cid, prov) {
  try {
    var k = porKatalog(cid); if (!k) return;
    var byly = String((k.properties || {}).porWyb || '').split(',').filter(Boolean);
    if (byly.indexOf(prov) < 0) byly.push(prov);
    wlasciwosci(k.id, { porWyb: byly.join(',') });
  } catch (e) {}
}

/* Usuń porównanie teraz (na Twoje polecenie) — folder i wszystko w nim, na stałe. Wybrane kopie zostają. */
function porUsun(z) {
  var cid = String(z.comparison_id || '');
  if (!/^cmp-[0-9a-f]{24}$/.test(cid)) return { ok: false, error: 'nieprawidłowy comparison_id' };
  var k = porKatalog(cid);
  if (k) porUsunPlik(k.id);
  zmianaPor();
  return { ok: true, usunieto: !!k };
}

/* Sprzątanie (z wyzwalacza co 15 minut): usuwa na stałe kopie po terminie i puste foldery porównań.
   Dysk pytany tylko wtedy, gdy coś ma termin, był niedawno zapis albo żyje jakieś porównanie (wtedy co godzinę,
   żeby zauważyć wyniki wrzucone ręcznie przy zamkniętej Pracowni); poza tym raz na dobę. */
function sprzataniePor(wymus) {
  var pw = PropertiesService.getScriptProperties(), t0 = Date.now();
  if (wymus !== true) {
    var tp = Number(pw.getProperty('terminPor')) || 0, zap = Number(pw.getProperty('porZapis')) || 0, pel = Number(pw.getProperty('pelnePor')) || 0;
    if ((!tp || t0 < tp) && t0 - zap > 2 * 3600000 && t0 - pel < 24 * 3600000) return;
  }
  var blokada = LockService.getScriptLock();
  if (!blokada.tryLock(5000)) return;
  try {
    pw.setProperty('pelnePor', String(t0));
    var teraz = Date.now(), katalogi = porKatalogi(), nastepny = 0, usuniete = [];
    var dzieci = katalogi.length ? porDzieci(katalogi.map(function (k) { return k.id; })) : [];
    try { porZablakane(katalogi, dzieci, teraz); } catch (e) { Logger.log('Porównaj AI — szukanie wyników ChatGPT: ' + e.message); }
    katalogi.forEach(function (k) {
      var kw = k.properties || {}, moje = dzieci.filter(function (f) { return (f.parents || []).indexOf(k.id) >= 0; }), zyje = 0, wpis = { nazwa: porZadanie(k).nazwa || k.name, pliki: [], wybrano: kw.porWyb || '', test: kw.porTest === '1' };
      moje.forEach(function (f) {
        try {
          var w = f.properties || {};
          if (!w.pracowniaPor) { f = porRejestruj(f, k, moje); w = f.properties || {}; }
          var doKiedy = Number(w.porDo) || ((Date.parse(f.createdTime) || teraz) + GODZINY_POR * 3600000);
          if (teraz >= doKiedy) { porUsunPlik(f.id); wpis.pliki.push(w.pracowniaPor === 'w' ? (DOSTAWCY_POR[w.porProv] || 'wynik') : w.pracowniaPor === 'o' ? 'kopia oryginału' : w.pracowniaPor === 'z' ? 'zlecenie' : f.name); return; }
          zyje++;
          if (!nastepny || doKiedy < nastepny) nastepny = doKiedy;
        } catch (e) { Logger.log('Porównaj AI — „' + f.name + '”: ' + ((e && e.message) || e)); zyje++; if (!nastepny || teraz + 3600000 < nastepny) nastepny = teraz + 3600000; }
      });
      var kDo = Number(kw.porDo) || 0;
      if (!zyje && teraz >= kDo) { porUsunPlik(k.id); wpis.folder = true; }
      else { zyje++; if (kDo > teraz && (!nastepny || kDo < nastepny)) nastepny = kDo; }
      if (wpis.pliki.length || wpis.folder) usuniete.push(wpis);
      if (zyje && (!nastepny || teraz + 3600000 < nastepny)) nastepny = teraz + 3600000;   // żyje porównanie: zajrzyj za godzinę (ręcznie wrzucone wyniki)
    });
    terminPor(nastepny, true);
    if (usuniete.length) zmianaPor();
    var doMaila = usuniete.filter(function (x) { return !x.test && x.pliki.length; });
    if (doMaila.length) mailPor(doMaila);
  } finally {
    blokada.releaseLock();
  }
}

function mailPor(lista) {
  var n = lista.length, slowo = n === 1 ? 'porównanie' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? 'porównania' : 'porównań';
  var wiersze = lista.map(function (x) {
    return '• ' + x.nazwa + ': usunięto ' + x.pliki.join(', ') + (x.folder ? ' (folder też)' : '') + '. ' +
      (x.wybrano ? (x.wybrano.indexOf(',') > 0 ? 'Wybrane wyniki (' : 'Wybrany wynik (') + x.wybrano.split(',').map(function (d) { return DOSTAWCY_POR[d] || d; }).join(', ') +
        (x.wybrano.indexOf(',') > 0 ? ') zostają' : ') zostaje') + ' w Odbitkach i w folderze „Odbitki/' + FOLDER_POR_WYB + '”.' : 'Nic nie wybrano — kopie wygasły bez wyboru.');
  });
  try {
    MailApp.sendEmail({ to: adresMail(), name: 'Pracownia Fotoksiążki',
      subject: 'Porównaj AI: usunięto kopie tymczasowe (' + n + ' ' + slowo + ')',
      body: 'Skrypt Pracowni usunął z Twojego Dysku Google na stałe kopie do porównania, którym minęło 24 godziny (' + kiedyPL(Date.now()) + '):\n\n' +
            wiersze.join('\n') + '\n\nOryginały zdjęć, wybrane wyniki i gotowe PDF nie zostały ruszone.' });
  } catch (e) { Logger.log('Porównaj AI — wiadomość nie wyszła: ' + ((e && e.message) || e)); }
}

function wynik(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
