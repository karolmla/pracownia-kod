# Pracownia – ChatGPT (Odbitki)

To jest druga „Pracownia” — dla ChatGPT. Robi w ChatGPT to samo, co w Odbitkach robi Gemini: poszerza zdjęcie do formatu odbitki („Pełny Kadr”), z tym samym poleceniem, tymi samymi formatami i tym samym DPI. Bez płatnego API: działa na Twoim abonamencie ChatGPT, jego narzędziami (generowanie obrazów, Python, Dysk Google).

Wyniki wracają do Pracowni przez Dysk Google, do zakładki **„Porównaj AI”**, i stoją tam obok wyników Gemini. Wybrany wynik idzie do projektu Odbitek, a dalej do zwykłego PDF Odbitek (arkusze, tył, kody QR, kopie) — ten sam kod, więc wydruki są identyczne.

## Co jest w tym folderze

| Plik | Do czego |
|---|---|
| `instrukcje_projektu.txt` | Wklejasz w „Instrukcje” projektu w ChatGPT. To „prompt” całej Pracowni dla ChatGPT. |
| `pracownia_chatgpt.py` | Pomocnik, którego ChatGPT uruchamia w swoim Pythonie. Na Dysku jest też jako `pracownia_chatgpt.py.txt`, bo źródła projektu w ChatGPT nie przyjmują plików .py. |
| `README.md` | Ten opis. |

## Ustawienie (raz, ok. 5 minut)

1. ChatGPT → **Projekty** → **Nowy projekt** → nazwa **Pracownia – ChatGPT**.
2. W projekcie: **Instrukcje** → wklej całą treść `instrukcje_projektu.txt` → Zapisz.
3. W projekcie: **Źródła** → **Dodaj źródło** → **Dysk Google** → link do folderu „Pracownia Fotoksiążki/ChatGPT – pliki projektu”. Skrypt Pracowni odświeża ten folder sam co dobę, więc projekt ma zawsze najnowsze pliki.
4. Dysk Google musi być połączony z ChatGPT (Ustawienia → Aplikacje → Google Drive), z prawem zapisu.

## Używanie

**Porównanie z Gemini (najczęściej):**
1. W Pracowni, w Odbitkach, przy zdjęciu dotknij **„⇆ Porównaj z ChatGPT”**. Pracownia założy zlecenie w folderze „Pracownia Fotoksiążki/Porównaj AI” na Dysku.
2. W ChatGPT, w projekcie „Pracownia – ChatGPT”, napisz: **Zrób zlecenia**.
3. ChatGPT zrobi wszystkie czekające zlecenia jedno po drugim, bez pytań, i zapisze wyniki na Dysku. Na końcu da raport.
4. Pracownia sama pokaże wyniki obok Gemini (sprawdza co 30 sekund, gdy zakładka jest otwarta). Wybierasz przyciskiem „Wybieram ChatGPT — zachowaj w projekcie” albo „Wybieram Gemini…”.

**Odbitki tylko w ChatGPT:** dołącz zdjęcia i napisz np. „Odbitki 10x15”. ChatGPT zrobi odbitki w pełnej rozdzielczości i PDF „Odbitki - dd.mm.rrrr.pdf” (każde zdjęcie na osobnej stronie w swoim rozmiarze).

## Co pomocnik robi tak samo jak Odbitki (sprawdzone)

- **Polecenie dla AI:** znak w znak to samo, co dostaje Gemini. Sprawdzone dla wszystkich 10 formatów × 10 rodzajów zdjęć (100/100 zgodnych).
- **Wymagania (settings_hash):** to samo dla tych samych 100 przypadków.
- **Format i DPI:** to samo dla tych samych 100 przypadków.
- **Numer porównania:** to samo zdjęcie i format daje ten sam numer co w Pracowni.
- **Plik do druku:** 10×15 cm z tego samego wyniku ma te same wymiary co w Odbitkach (5122×7683 px, 1301 DPI). Obraz praktycznie taki sam (PSNR 43 dB); różnica wynika tylko z innego skalowania w przeglądarce i w Pythonie.
- **Dopasowanie:** wynik wypełnia format i jest wyśrodkowany, jak domyślnie w Odbitkach. Bez automatycznego wyostrzania — tak jak wynik wybrany w „Porównaj AI”.
- **Data z EXIF:** odczytywana jak w Odbitkach (DateTimeOriginal, potem DateTime). Znak daty wygląda jak w Odbitkach.
- **Biała ramka przy odmowie AI:** te same wymiary co w Odbitkach.

## Czego tu nie ma (i dlaczego)

- **Ekranu z przyciskami jak w Gemini Canvas.** ChatGPT nie ma dziś miejsca, w którym strona sama wywołuje generowanie obrazów bez płatnego API, więc Pracownia dla ChatGPT to projekt z instrukcjami, a nie aplikacja.
- **Arkuszy A4/A3, tyłu zdjęcia, kodów QR i planera kopii w ChatGPT.** Robią je Odbitki w Pracowni. Dwa osobne silniki PDF dawałyby różne wydruki.
- **Obejścia limitów ChatGPT.** Gdy ChatGPT trafi na limit obrazów, zapisuje, co zrobił. Przy następnym „Zrób zlecenia” zaczyna od zleceń bez wyniku.

## Gdzie ChatGPT zapisuje wyniki

W folderze zlecenia, pod nazwą „B – ChatGPT – <zdjęcie> – cmp-….png”. Jeśli nie umie wybrać folderu, zapisuje z tą nazwą w „Moim dysku”. Skrypt Pracowni (wersja 8) sam znajdzie plik po numerze i przeniesie go do właściwego folderu, także przy zamkniętej Pracowni (sprzątanie co 15 minut). Obrazów bez tej nazwy (np. grafik z innych projektów) skrypt nie rusza.

Kopie do porównania znikają same po 24 godzinach. Wybrany wynik zostaje w projekcie Odbitek i w „Odbitki/Wybrane z Porównaj AI”.
