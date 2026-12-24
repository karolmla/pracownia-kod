# Porównaj AI — instrukcja (Pracownia Fotoksiążki, wersja 94)

## W Gemini Canvas: nic do wklejania

Starter w Canvas zawsze wczytuje najnowszy `pracownia.js` z GitHuba. Po wgraniu wersji 94 nowa zakładka pojawi się sama:
kafel „Porównaj AI” w menu (zaraz po Odbitkach) i przycisk „Porównaj” w górnym pasku.

Skrypt Google (zapis na Dysk) zaktualizuje się sam do wersji 7. Raz dziennie, ok. 4:00, sprawdza GitHuba. Wersja 7 nie potrzebuje
nowych zgód Google, więc instaluje się bez komputera, a Ty dostajesz wiadomość „Skrypt Pracowni zaktualizował się sam: wersja 7”.
Do tego czasu zakładka działa w trybie „tylko na tym urządzeniu” (import przyciskiem) i mówi to wprost.

## Jak porównać odbitkę

1. **Odbitki**: wgraj zdjęcie i wybierz format. Gemini dorysuje tło (Pełny Kadr) jak zawsze.
2. Przy wyniku dotknij **„⇆ Porównaj z ChatGPT”**. Na Dysku powstanie folder
   `Pracownia Fotoksiążki › Porównaj AI › <data> – <zdjęcie> – <format>`. W folderze będą: kopia oryginału, `1 – zlecenie dla ChatGPT.txt`
   (to samo polecenie, które dostało Gemini) oraz wynik A z Gemini.
   Kilka zdjęć naraz: w zakładce „Porównaj AI”, krok 01, zaznacz zdjęcia i dotknij „Porównaj zaznaczone z ChatGPT”.
3. **ChatGPT**: w projekcie **„Pracownia – ChatGPT”** napisz **Zrób zlecenia** (ustawienie projektu: folder `chatgpt/`, plik `README.md`).
   ChatGPT zrobi wszystkie czekające zlecenia po kolei, bez pytań, i zapisze wyniki w ich folderach (albo w „Moim dysku” z numerem
   zlecenia w nazwie — skrypt sam przeniesie je na miejsce).
4. Bez projektu: w nowej rozmowie dołącz z Dysku Google oryginał i plik zlecenia z tego folderu, poproś o jeden obraz i zapisz go w tym
   samym folderze. Możesz też zapisać obraz w telefonie i w Pracowni dotknąć „Dodaj wynik ChatGPT” („Z urządzenia” albo „Zdjęcia Google”).
5. **Porównaj AI**: wynik ChatGPT pojawi się sam obok wyniku Gemini. Gdy zakładka jest otwarta i czeka na wynik, Pracownia zagląda do folderu co 30 sekund.
   Masz do wyboru trzy widoki: obok siebie, suwak A/B i z oryginałem. Powiększenie i przesuwanie działa na obu obrazach naraz.
6. Dotknij **„Wybieram Gemini — zachowaj w projekcie”** albo **„Wybieram ChatGPT — zachowaj w projekcie”**.
   Potwierdzenie pojawia się dopiero po sprawdzeniu zapisu.
   - Pełny plik zostaje w pamięci Pracowni na tym urządzeniu. Jest sprawdzony sumą SHA-256.
   - W projekcie Odbitek wybrany obraz staje się wynikiem tego zdjęcia w tym formacie. Nie przechodzi ponownie przez Gemini.
   - Kopia trafia na Dysk do `Pracownia Fotoksiążki › Odbitki › Wybrane z Porównaj AI`.
7. Dalej jak zwykle w Odbitkach: kadr, data, tył i „Pobierz PDF”. Format papieru, DPI, arkusze A4/A3, duplex, daty i miarka zostają takie, jak ustawisz w Odbitkach.

Kopie do porównania (A, B, kopia oryginału i zlecenie) znikają same 24 godziny po utworzeniu, także przy zamkniętej Pracowni.
Po każdym takim sprzątaniu dostajesz jedną wiadomość e-mail. Oryginały, wybrane wyniki i gotowe PDF zostają.

## Pozostałe aplikacje

Wybrane obrazy są dostępne w każdej aplikacji Pracowni. Przy wgrywaniu zdjęć okienko „Skąd wziąć zdjęcia?” ma trzecią ikonkę:
**„Wybrane z Porównaj AI”**. Pojawia się, gdy coś już wybrałeś. Obraz trafia do aplikacji bajt w bajt.
W Odbitkach taki obraz jest rozpoznawany i nie idzie ponownie do Gemini. Pozostałe aplikacje (Ramki, Okładka, Generator) traktują go jak zwykłe zdjęcie,
według swoich zasad. Ramki w trybie bezpiecznym kładą zdjęcie na kartce w oryginale.

## Synology (opcjonalnie)

Folder „Porównaj AI” może mieć kopię lustrzaną na Twoim Synology. Służy do tego pakiet **Cloud Sync**: Dysk Google → Synology, kierunek „tylko pobieranie”.
Pracownia nie łączy się z serwerem i nim nie steruje. Kopie na Synology znikną tylko wtedy, gdy Cloud Sync przenosi usunięcia.
Folder „Odbitki/Wybrane z Porównaj AI” może się synchronizować na stałe, jako archiwum wybranych wyników.

## Co sprawdzono (czas przyspieszony w atrapie skryptu — patrz raport)

- Skrypt w wersji 7: 54 sprawdzenia na atrapie Apps Script i Dysku Google (prawdziwy kod skryptu, czas przesuwany w teście).
- Samoczynna aktualizacja z wersji 6 do 7: kod dostępu i e-mail przechodzą do nowego kodu, wdrożenie się przestawia, przychodzi wiadomość.
- Pełny przebieg w przeglądarce Chromium (wymiary tabletu): Odbitki → Gemini (atrapa) → porównanie → wynik ChatGPT wrzucony do folderu →
  lista sama się odświeża → podgląd → wybór → zapis → PDF z Odbitek → ponowne otwarcie → wygaśnięcie.
