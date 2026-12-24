# comparison-v1 — wspólny format „Porównaj AI”

Format opisuje jeden wynik obróbki jednego zdjęcia (wariant), który ma być porównany z wynikiem innego dostawcy.
Używają go Pracownia Fotoksiążki (Gemini Canvas), skrypt Google Pracowni (wersja 7) i — jeśli zostanie tak zrobiona — kopia aplikacji w ChatGPT.

## 1. Rekord wyniku (dokładnie 13 pól)

```json
{
  "schema_version": 1,
  "comparison_id": "cmp-3f1c9a0b7e2d4c6a8b1e0f92",
  "source_sha256": "9d3c…64 znaki hex…",
  "settings_hash": "b71e…64 znaki hex…",
  "variant_id": "chatgpt-5a0c2e9f3b7d1a44",
  "provider": "chatgpt",
  "created_at": "2026-12-25T09:12:03.000Z",
  "expires_at": "2026-12-26T09:12:03.000Z",
  "asset_ref": "drive:1AbC…",
  "asset_sha256": "5a0c2e9f3b7d1a44…64 znaki hex…",
  "mime_type": "image/png",
  "width": 1024,
  "height": 1536
}
```

| Pole | Znaczenie |
|---|---|
| `schema_version` | zawsze `1` |
| `comparison_id` | `"cmp-"` + pierwsze 24 znaki hex z SHA-256 tekstu `source_sha256 + ":" + settings_hash` (UTF-8). Liczony, nie losowany — to samo zdjęcie i te same wymagania dają zawsze to samo porównanie, w każdej aplikacji |
| `source_sha256` | SHA-256 (hex, małe litery) **bajtów pliku oryginału** — dokładnie tego pliku, który dostał model |
| `settings_hash` | SHA-256 (hex) kanonicznego JSON wymagań obróbki (pkt 2). Bez nazwy producenta modelu |
| `variant_id` | `provider + "-" +` pierwsze 16 znaków `asset_sha256`. Ten sam plik od tego samego dostawcy = ten sam wariant (brak duplikatów) |
| `provider` | `"gemini"` albo `"chatgpt"` |
| `created_at` | chwila utworzenia **kopii do porównania** (UTC, ISO 8601 z `Z`). Ustala ją ten, kto przechowuje kopię: skrypt Google (chwila rozpoczęcia zapisu albo pojawienia się pliku w folderze), a bez folderu — Pracownia |
| `expires_at` | dokładnie `created_at + 24 h`. Odświeżanie, odczyt i wybór niczego nie przedłużają |
| `asset_ref` | gdzie leży plik: `drive:<id pliku na Dysku>` albo `local:<variant_id>` (tylko na tym urządzeniu) |
| `asset_sha256` | SHA-256 (hex) bajtów pliku wyniku — do sprawdzenia integralności przy każdym przekazaniu |
| `mime_type` | `image/png`, `image/jpeg` albo `image/webp` |
| `width`, `height` | wymiary w pikselach. Pracownia i tak mierzy plik po pobraniu i pokazuje rzeczywiste wymiary; różnicę zaznacza |

Odpowiedzi skryptu dodają do rekordu pola pomocnicze spoza formatu: `nazwa`, `rozmiar`, `link`. Plik rekordu eksportowany do innej aplikacji ma tylko 13 pól z tabeli.

## 2. Wymagania obróbki i `settings_hash`

`settings` to obiekt JSON z wymaganiami — tymi samymi dla obu dostawców. Nie może zawierać nazwy producenta ani modelu:
klucze `provider`, `dostawca`, `producent`, `model`, `model_name`, `nazwa_modelu`, `vendor`, `engine`, `silnik` (na dowolnej głębokości) są odrzucane.

Kanoniczny JSON:
- obiekty: klucze po normalizacji Unicode NFC, posortowane wg kodów UTF-16 (zwykłe sortowanie napisów w JavaScript), bez spacji;
- napisy: po normalizacji NFC, zapisane jak `JSON.stringify`;
- liczby jak `JSON.stringify` (bez `NaN` i nieskończoności), `true`/`false`/`null` bez zmian, tablice w tej samej kolejności.

`settings_hash = sha256_hex(utf8(kanon(settings)))`.

Wymagania z Odbitek (Pełny Kadr) wyglądają tak — `polecenie` to dokładnie ten sam tekst, który Odbitki wysyłają do Gemini:

```json
{
  "schemat": "odbitki-pelny-kadr-1",
  "format_cm": { "szer": 10, "wys": 15 },
  "proporcje": "2:3",
  "docelowo_px": { "szer": 4724, "wys": 7087 },
  "polecenie": "Rozszerz to zdjęcie tak, aby wypełniło kadr o proporcjach 2:3 — docelowo ok. 4724×7087 px, czyli wydruk 10×15 cm.\n\nWAŻNE ZASADY:\n1. …"
}
```

Inne zdjęcie (spoza Odbitek): `{ "schemat": "wlasne-1", "polecenie": "…" }`.

Zasada łączenia: wyniki trafiają do jednej pary **tylko** wtedy, gdy mają ten sam `comparison_id`, czyli ten sam oryginał (bajt w bajt) i te same wymagania. Pracownia ani skrypt nie łączą niczego „na oko”.

## 3. Karta zlecenia

Przy tworzeniu porównania skrypt kładzie w folderze plik `1 – zlecenie dla ChatGPT.txt`: kroki dla ChatGPT, polecenie, a na końcu kartę w JSON:

```json
{ "schema_version": 1, "typ": "zlecenie", "comparison_id": "cmp-…", "source_sha256": "…", "settings_hash": "…",
  "settings": { … }, "nazwa": "IMG_1234.jpg", "format": "10×15 cm (pionowo)",
  "created_at": "…Z", "expires_at": "…Z" }
```

Aplikacja ChatGPT nie musi niczego przeliczać: przepisuje `comparison_id`, `source_sha256` i `settings_hash` z karty, a liczy tylko `asset_sha256`, `width` i `height` swojego wyniku.

## 4. Wspólny folder (Dysk Google, skrypt Pracowni od wersji 7)

```
Pracownia Fotoksiążki/
  Porównaj AI/                              ← kopie tymczasowe (24 h)
    24.12.2026 23.10 – IMG_1234.jpg – 10×15 cm (pionowo)/
      0 – oryginał – IMG_1234.jpg
      1 – zlecenie dla ChatGPT.txt
      A – Gemini – IMG_1234 – 10×15 cm (pionowo).png
      B – ChatGPT – ChatGPT Image ….png
  Odbitki/
    Wybrane z Porównaj AI/                  ← kopie wybranych wyników (zostają)
```

Pliki mają znaczniki we właściwościach Dysku (`pracowniaPor`, `porId`, `porSha`, `porDo`…). Skrypt usuwa wyłącznie foldery i pliki z tym znacznikiem.
Obraz zapisany w folderze porównania ręcznie (np. z aplikacji ChatGPT przez „Udostępnij → Dysk”) skrypt podpisuje jako wynik `chatgpt` z terminem 24 h od chwili jego pojawienia się na Dysku. Kopia oryginału ani plik identyczny z już obecnym wynikiem nie zostanie uznany za wynik.

## 5. Przesyłanie i odbieranie — API skryptu Google

Adres: adres aplikacji internetowej skryptu (`https://script.google.com/macros/s/…/exec`). Każde zapytanie to `POST` z treścią JSON
i nagłówkiem `Content-Type: text/plain;charset=utf-8` (bez zapytania wstępnego CORS). Pole `kod` = kod dostępu skryptu.
Kodu nie wpisuje się w kod aplikacji: użytkownik podaje go w ustawieniach (w Pracowni jest w prywatnym starterze albo w menu).

| Akcja | Wejście | Wynik |
|---|---|---|
| `por_nowe` | `porownanie: { source_sha256, settings, settings_hash?, comparison_id?, nazwa, format }` | `{ ok, istnialo?, porownanie }` — folder i zlecenie; drugi raz to samo = to samo porównanie |
| `start` + `por` | `nazwa, typ, rozmiar, por: { rola, comparison_id, provider, asset_sha256, mime_type, width, height, nazwa }` | `{ ok, sesja }` albo `{ ok, duplikat: true, wariant }` |
| `czesc` | `sesja, od, rozmiar, dane` (base64, części po 5 MB) **i to samo `por`** | `{ ok, gotowe: false }` … a po ostatniej części `{ ok, gotowe: true, wariant }` |
| `stan` | `sesja, rozmiar, por` | ile bajtów dotarło (wznawianie) |
| `por_lista` | — | `{ ok, teraz, porownania: [{ comparison_id, nazwa, format, settings, utworzono, wygasa, wybrano, oryginal, warianty: [rekord…] }] }` — tylko kopie przed terminem |
| `por_pobierz` | `id, od, ile` (do 6 MB) | `{ ok, rozmiar, typ, sha256, dane }`; po terminie `{ ok: false, wygaslo: true }` |
| `por_zachowaj` | `id` (wyniku), `nazwa` | kopia do `Odbitki/Wybrane z Porównaj AI`, sprawdzona sumą SHA-256 |
| `por_usun` | `comparison_id` | usuwa folder porównania teraz (wybrane kopie zostają) |

`rola`: `oryginal` (musi mieć `asset_sha256 = source_sha256`), `wynik` (A albo B) albo `wybrany` (wysłanie wybranego pliku, gdy kopia tymczasowa już wygasła).
Po ostatniej części skrypt porównuje sumę SHA-256 pliku na Dysku z `asset_sha256`; gdy się nie zgadza, usuwa plik i zwraca błąd.
Ten sam plik od tego samego dostawcy w tym samym porównaniu zwraca `duplikat: true` i nie tworzy drugiej kopii.

Odbieranie: `por_lista` (Pracownia pyta co 30 s, gdy zakładka jest otwarta i czeka na wynik; co 2 min, gdy niczego nie brakuje; co 5 min w tle) i `por_pobierz` w częściach. To tylko odczyt plików — nie uruchamia żadnego modelu.

Klient wzorcowy (przeglądarka albo Node 18+): `porownaj/porownaj-klient.js`.

## 6. Wygasanie

- Każda kopia (A, B, kopia oryginału, zlecenie) ma własny termin: 24 h od utworzenia. A i B wygasają osobno.
- Po terminie skrypt od razu przestaje oddawać plik (`por_lista` go pomija, `por_pobierz` odmawia).
- Fizyczne usunięcie: wyzwalacz czasowy skryptu co 15 minut usuwa pliki po terminie **na stałe** (Drive API `files.delete`, bez kosza). Opóźnienie: do ok. 15 minut po terminie (plus zwykłe opóźnienie wyzwalaczy Google, zwykle kilka minut). Plik wrzucony ręcznie do folderu przy zamkniętej Pracowni skrypt zauważa przy sprawdzeniu co godzinę — usuwa go najpóźniej ok. 1 h 15 min po terminie.
- Gdy z folderu porównania zniknie wszystko, skrypt usuwa też folder. Po każdym sprzątaniu, które coś usunęło, przychodzi jedna wiadomość e-mail.
- Nie są usuwane: oryginały zdjęć (w Twoich zdjęciach, w telefonie i w projekcie Odbitek), wybrane wyniki (pamięć Pracowni, projekt Odbitek, `Odbitki/Wybrane z Porównaj AI`) ani gotowe PDF.
- Kopie w pamięci urządzenia (podgląd i miniatury w Pracowni) Pracownia usuwa po terminie, gdy jest otwarta (co minutę) albo przy następnym otwarciu; do tego czasu są niedostępne.
- Kopii, które ktoś pobrał, wkleił do rozmowy z ChatGPT albo przeniósł na inne urządzenie (np. lustro na Synology), moduł nie kontroluje i ich nie usuwa.
