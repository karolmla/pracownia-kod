# -*- coding: utf-8 -*-
"""
Pracownia – ChatGPT · pomocnik Odbitek („Pełny Kadr”) i „Porównaj AI”
Wersja 2 · 25.12.2026 · https://github.com/karolmla/pracownia-kod/tree/main/chatgpt

Ten plik uruchamia ChatGPT w swoim Pythonie (wystarczy Pillow i biblioteka standardowa).
Liczy dokładnie tak samo jak Odbitki w Pracowni Fotoksiążki: te same formaty, to samo DPI,
to samo polecenie dla AI i to samo dopasowanie kadru. Niczego nie wysyła do internetu.
Wyniku AI nie poprawia: bez przycinania, skalowania, zmian kolorów i ostrości, chyba że
użytkownik sam poprosi o odbitkę do druku (funkcja odbitka) albo o białą ramkę.

Najważniejsze funkcje:
  z = wczytaj_zlecenie(tekst_albo_plik)    # „1 – zlecenie dla ChatGPT.txt” z folderu Porównaj AI
  sprawdz_oryginal('/mnt/data/oryginal.jpg', z)
  sprawdz_wynik('/mnt/data/wynik.png', z)
  plik = zapisz_wynik('/mnt/data/wynik.png', z)   # te same bajty, tylko właściwa nazwa
  z = nowe_zlecenie('/mnt/data/zdjecie.jpg', '10x15')   # Odbitki tylko w ChatGPT
  o = odbitka('/mnt/data/wynik.png', z)              # plik do druku w pełnej rozdzielczości
  pdf([o])                                          # „Odbitki - dd.mm.rrrr.pdf”
  biala_ramka('/mnt/data/zdjecie.jpg', z)            # gdy AI odmówi
"""
import datetime
import hashlib
import json
import math
import os
import re
import shutil
import unicodedata

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

WERSJA = '2 · 25.12.2026'
Image.MAX_IMAGE_PIXELS = None   # odbitki 20×30 cm w 1200 DPI mają ponad 130 mln pikseli

# ---------- te same stałe co w Odbitkach ----------
FORMATY = [
    ('9x13', 9, 13, '9 × 13 cm'),
    ('10x15', 10, 15, '10 × 15 cm'),
    ('11x15', 11, 15, '11 × 15 cm'),
    ('13x18', 13, 18, '13 × 18 cm'),
    ('15x20', 15, 20, '15 × 20 cm'),
    ('15x21', 15, 21, '15 × 21 cm'),
    ('20x25', 20, 25, '20 × 25 cm'),
    ('20x30', 20, 30, '20 × 30 cm'),
    ('21x30', 21, 30, '21 × 30 cm (A4)'),
    ('kw15', 15, 15, '15 × 15 cm (kwadrat)'),
]
DPI = 1200
PRINT_MIN_LONG_PX = 7680          # „8K” na dłuższym boku
CANVAS_AREA_CAP = 200000000       # tyle pikseli Odbitki renderują najwyżej (Chrome, Android, komputer)
WHITE_FRAME_MARGIN = 0.03
MALO_DPI = 150                    # poniżej tego Odbitki ostrzegają, że odbitka może być mniej ostra
SCHEMAT = 'odbitki-pelny-kadr-1'
KATALOG = '/mnt/data' if os.path.isdir('/mnt/data') else os.getcwd()


# ---------- liczby i tekst dokładnie jak w JavaScripcie ----------
def _js_round(x):
    return int(math.floor(x + 0.5))


def round1(n):
    v = _js_round(n * 10) / 10
    return int(v) if float(v).is_integer() else v


def _js_num(x):
    if isinstance(x, bool):
        return 'true' if x else 'false'
    if isinstance(x, int):
        return str(x)
    x = float(x)
    if not math.isfinite(x):
        raise ValueError('liczba spoza zakresu')
    return str(int(x)) if x.is_integer() and abs(x) < 1e21 else repr(x)


def _js_str(s):
    return json.dumps(s, ensure_ascii=False)


def kanon(v):
    """Kanoniczny JSON (NFC, klucze posortowane, bez spacji) — ten sam co w Pracowni i w skrypcie Google."""
    if v is None:
        return 'null'
    if isinstance(v, bool):
        return 'true' if v else 'false'
    if isinstance(v, str):
        return _js_str(unicodedata.normalize('NFC', v))
    if isinstance(v, (int, float)):
        return _js_num(v)
    if isinstance(v, (list, tuple)):
        return '[' + ','.join(kanon(x) for x in v) + ']'
    if isinstance(v, dict):
        klucze = sorted(((unicodedata.normalize('NFC', k), k) for k in v.keys()), key=lambda p: p[0].encode('utf-16-be'))
        return '{' + ','.join(_js_str(a) + ':' + kanon(v[b]) for a, b in klucze) + '}'
    raise ValueError('niedozwolona wartość w wymaganiach')


def sha256_tekstu(s):
    return hashlib.sha256(s.encode('utf-8')).hexdigest()


def sha256_pliku(sciezka):
    h = hashlib.sha256()
    with open(sciezka, 'rb') as f:
        for kawalek in iter(lambda: f.read(1 << 20), b''):
            h.update(kawalek)
    return h.hexdigest()


def settings_hash(settings):
    return sha256_tekstu(kanon(settings))


def comparison_id(source_sha256, set_hash):
    return 'cmp-' + sha256_tekstu(source_sha256 + ':' + set_hash)[:24]


# ---------- formaty, DPI i polecenie (port funkcji z Odbitek) ----------
def format_cm(format_id):
    """'10x15', '10×15', '13x18' albo 'kw15' → (krótszy, dłuższy) w cm."""
    s = str(format_id).strip().lower().replace('×', 'x').replace(' ', '').replace('cm', '')
    for fid, a, b, _ in FORMATY:
        if s in (fid, '%dx%d' % (a, b), '%dx%d' % (b, a)):
            return a, b
    m = re.match(r'^(\d+(?:[.,]\d+)?)x(\d+(?:[.,]\d+)?)$', s)
    if m:
        a, b = float(m.group(1).replace(',', '.')), float(m.group(2).replace(',', '.'))
        return min(a, b), max(a, b)
    raise ValueError('nieznany format: %s (dostępne: %s)' % (format_id, ', '.join(f[0] for f in FORMATY)))


def oriented_target_cm(w, h, short, long):
    """Jak orientedTargetCm(): zdjęcie pionowe (albo kwadratowe) → format pionowy."""
    if short == long:
        return {'w': short, 'h': long}
    portrait = True if (not w or not h) else (h >= w)
    return {'w': short, 'h': long} if portrait else {'w': long, 'h': short}


def print_dpi(w_cm, h_cm):
    long_in = max(w_cm, h_cm) / 2.54
    return max(DPI, int(math.ceil(PRINT_MIN_LONG_PX / long_in))) if long_in > 0 else DPI


def target_px(t):
    d = print_dpi(t['w'], t['h'])
    return {'w': _js_round(t['w'] / 2.54 * d), 'h': _js_round(t['h'] / 2.54 * d)}


def safe_dpi(w_cm, h_cm):
    base = print_dpi(w_cm, h_cm)
    wpx, hpx = w_cm / 2.54 * base, h_cm / 2.54 * base
    if wpx * hpx > CANVAS_AREA_CAP:
        return max(20, int(math.floor(base * math.sqrt(CANVAS_AREA_CAP / (wpx * hpx)))))
    return base


def _gcd(a, b):
    a, b = _js_round(a), _js_round(b)
    while b:
        a, b = b, a % b
    return a


def ratio_label(w, h):
    d = _gcd(w, h) or 1
    return '%d:%d' % (_js_round(w / d), _js_round(h / d))


def format_txt(t):
    a, b = round1(min(t['w'], t['h'])), round1(max(t['w'], t['h']))
    return (_js_num(a).replace('.', ',') + '×' + _js_num(b).replace('.', ',') + ' cm' +
            ('' if t['w'] == t['h'] else (' (pionowo)' if t['h'] > t['w'] else ' (poziomo)')))


def polecenie(src_w, src_h, t):
    """Port buildPrompt() z Odbitek — znak w znak ten sam tekst, który dostaje Gemini."""
    sr, tr = src_w / src_h, t['w'] / t['h']
    px = target_px(t)
    if abs(sr - tr) < 0.01:
        kierunek = 'równomiernie z każdej strony (zdjęcie już niemal idealnie pasuje do tych proporcji)'
    elif sr > tr:
        kierunek = 'głównie u góry i u dołu kadru (zdjęcie jest proporcjonalnie szersze niż docelowy format)'
    else:
        kierunek = 'głównie po lewej i prawej stronie kadru (zdjęcie jest proporcjonalnie węższe niż docelowy format)'
    return ('Rozszerz to zdjęcie tak, aby wypełniło kadr o proporcjach ' + ratio_label(t['w'], t['h']) +
            ' — docelowo ok. ' + str(px['w']) + '×' + str(px['h']) + ' px, czyli wydruk ' +
            _js_num(round1(t['w'])) + '×' + _js_num(round1(t['h'])) + ' cm.\n\n' +
            'WAŻNE ZASADY:\n' +
            '1. Zachowaj całą oryginalną fotografię bez zmian — bez kadrowania, przycinania, rozciągania ani zniekształcania.\n' +
            '2. Dorysuj naturalne, spójne tło/otoczenie ' + kierunek + '. Dopasuj styl, ostrość, ziarno, kolorystykę, perspektywę i oświetlenie do oryginału, tak by przejście było niewidoczne.\n' +
            '3. Nie dodawaj żadnych białych ramek, marginesów ani obramowań — całość ma wyglądać jak jedno naturalne zdjęcie.\n' +
            '4. W dorysowanej części nie dodawaj nowych osób, obiektów ani napisów — to ma być logiczna kontynuacja tła.\n' +
            '5. Zostaw odrobinę zapasu (dodatkowy margines ok. 8–10%), żebym mógł delikatnie doprecyzować kadrowanie.\n' +
            '6. Wygeneruj w najwyższej dostępnej rozdzielczości (4K, jeśli to możliwe).\n' +
            '7. Nie zmieniaj osób na zdjęciu — twarzy, sylwetek, fryzur ani ubrań. Rozszerzasz wyłącznie tło wokół nich.')


def ustawienia(src_w, src_h, format_id):
    """Wymagania obróbki w kształcie Porównaj AI (comparison-v1) — bez nazwy modelu."""
    a, b = format_cm(format_id)
    t = oriented_target_cm(src_w, src_h, a, b)
    px = target_px(t)
    return {'schemat': SCHEMAT, 'format_cm': {'szer': round1(t['w']), 'wys': round1(t['h'])},
            'proporcje': ratio_label(t['w'], t['h']), 'docelowo_px': {'szer': px['w'], 'wys': px['h']},
            'polecenie': polecenie(src_w, src_h, t)}


# ---------- pliki ----------
def wymiary(sciezka, obrot_exif=True):
    """Wymiary obrazu; z obrotem EXIF tak jak w przeglądarce (Odbitki widzą zdjęcie już obrócone)."""
    with Image.open(sciezka) as im:
        w, h = im.size
        if obrot_exif:
            try:
                o = im.getexif().get(0x0112, 1)
            except Exception:
                o = 1
            if o in (5, 6, 7, 8):
                w, h = h, w
        return w, h, im.format, im.mode


def data_exif(sciezka):
    """Data zrobienia zdjęcia jak w Odbitkach: DateTimeOriginal, a gdy go nie ma — DateTime; tylko JPEG. 'RRRR-MM-DD' albo None."""
    try:
        with Image.open(sciezka) as im:
            if im.format != 'JPEG':
                return None
            ex = im.getexif()
            s = None
            try:
                s = ex.get_ifd(0x8769).get(0x9003)
            except Exception:
                s = None
            s = s or ex.get(0x0132)
            m = re.match(r'^(\d{4}):(\d{2}):(\d{2})', str(s or ''))
            return '%s-%s-%s' % m.groups() if m else None
    except Exception:
        return None


def _polska_teraz():
    teraz = datetime.datetime.now(datetime.timezone.utc)
    try:
        from zoneinfo import ZoneInfo
        return teraz.astimezone(ZoneInfo('Europe/Warsaw'))
    except Exception:
        r = teraz.year

        def ostatnia_niedziela(mies):
            d = datetime.datetime(r, mies, 31 if mies in (3, 10) else 30, 1, tzinfo=datetime.timezone.utc)
            return d - datetime.timedelta(days=(d.weekday() + 1) % 7)
        letni = ostatnia_niedziela(3) <= teraz < ostatnia_niedziela(10)
        return teraz.astimezone(datetime.timezone(datetime.timedelta(hours=2 if letni else 1)))


def _godziny(n):
    if n == 1:
        return '1 godzina'
    if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14:
        return '%d godziny' % n
    return '%d godzin' % n


def _czysta_nazwa(s, ile=100):
    s = re.sub(r'[\\/:*?"<>|\x00-\x1f]+', ' ', str(s or 'zdjęcie')).strip()
    s = re.sub(r'\s+', ' ', s)
    s = re.sub(r'\.(jpe?g|png|webp|heic|heif|gif|bmp|tiff?)$', '', s, flags=re.I).strip() or 'zdjęcie'
    return s[:ile]


# ---------- Porównaj AI: zlecenie z Pracowni ----------
class Zlecenie(dict):
    """Zlecenie jak słownik, z polami także jako atrybuty: z.polecenie, z.comparison_id, z.format …"""
    __getattr__ = dict.get


def wczytaj_zlecenie(tekst_albo_plik):
    """Czyta „1 – zlecenie dla ChatGPT.txt” (tekst albo ścieżkę). Sprawdza, czy dane są całe i czy nie minął termin."""
    tekst = tekst_albo_plik
    if isinstance(tekst, str) and len(tekst) < 4096 and os.path.isfile(tekst):
        with open(tekst, encoding='utf-8') as f:
            tekst = f.read()
    m = re.search(r'Dane techniczne \(comparison-v1, nie zmieniaj\):\s*(\{.*\})\s*$', tekst, re.S)
    if not m:
        raise ValueError('To nie jest zlecenie z Pracowni: brak linii „Dane techniczne (comparison-v1, nie zmieniaj)”.')
    d = json.loads(m.group(1))
    if d.get('schema_version') != 1 or d.get('typ') != 'zlecenie':
        raise ValueError('Nieznana wersja zlecenia.')
    s = d.get('settings') or {}
    if settings_hash(s) != d.get('settings_hash'):
        raise ValueError('Zlecenie jest uszkodzone: wymagania nie zgadzają się z settings_hash.')
    if comparison_id(d.get('source_sha256', ''), d.get('settings_hash', '')) != d.get('comparison_id'):
        raise ValueError('Zlecenie jest uszkodzone: comparison_id nie pasuje do oryginału i wymagań.')
    p = re.search(r'==== POLECENIE ====\n(.*)\n==== KONIEC POLECENIA ====', tekst, re.S)
    pol = s.get('polecenie') if isinstance(s.get('polecenie'), str) else (p.group(1) if p else '')
    wygasa = datetime.datetime.fromisoformat(d['expires_at'].replace('Z', '+00:00'))
    zostalo = (wygasa - datetime.datetime.now(datetime.timezone.utc)).total_seconds()
    fc = s.get('format_cm') or {}
    z = Zlecenie(d)
    z.update({'polecenie': pol, 'wygaslo': zostalo <= 0, 'zostalo_godzin': max(0, int(zostalo // 3600)),
              'cel_cm': {'w': fc.get('szer'), 'h': fc.get('wys')} if fc else None,
              'docelowo_px': s.get('docelowo_px'), 'proporcje': s.get('proporcje'),
              'nazwa_wyniku': nazwa_wyniku(d.get('nazwa'), d.get('comparison_id'))})
    n = re.search(r'^Nazwa pliku z wynikiem: (B – ChatGPT – .+\.png)\s*$', tekst, re.M)
    if n and d.get('comparison_id') in n.group(1):
        z['nazwa_wyniku'] = n.group(1)          # nazwa podana przez Pracownię ma pierwszeństwo
    return z


def pokaz(z):
    """Krótki opis zlecenia po polsku."""
    t = z.get('cel_cm') or {}
    orient = '' if t.get('w') == t.get('h') else (' (pionowo)' if (t.get('h') or 0) > (t.get('w') or 0) else ' (poziomo)')
    linie = ['Zdjęcie: %s' % z.get('nazwa'),
             'Format: %s%s · proporcje %s · docelowo ok. %s×%s px' % (z.get('format') or '?', '' if z.get('format') else orient, z.get('proporcje'),
                                                                     (z.get('docelowo_px') or {}).get('szer'), (z.get('docelowo_px') or {}).get('wys')),
             'Numer: %s' % z.get('comparison_id'),
             ('Termin MINĄŁ — Pracownia nie przyjmie już wyniku.' if z.get('wygaslo') else
              'Zostało: %s (potem kopie same znikają).' % _godziny(z.get('zostalo_godzin') or 0)),
             'Nazwa pliku z wynikiem: %s' % z.get('nazwa_wyniku')]
    print('\n'.join(linie))
    return linie


def nazwa_wyniku(nazwa, cid, rozszerzenie='png'):
    """Nazwa, po której Pracownia rozpozna wynik nawet zapisany w innym folderze: „B – ChatGPT – <zdjęcie> – <numer>.png”."""
    return 'B – ChatGPT – %s – %s.%s' % (_czysta_nazwa(nazwa, 90), cid, rozszerzenie.lstrip('.').lower())


def sprawdz_oryginal(sciezka, z):
    """Czy dołączone zdjęcie to oryginał z tego zlecenia (ta sama suma SHA-256)."""
    sha = sha256_pliku(sciezka)
    w, h, fmt, _ = wymiary(sciezka)
    if sha == z.get('source_sha256'):
        txt = 'To dokładnie oryginał z tego zlecenia (%d×%d px).' % (w, h)
        ok = True
    else:
        t = z.get('cel_cm') or {}
        zgodna = (h >= w) == ((t.get('h') or 0) >= (t.get('w') or 0)) or t.get('w') == t.get('h')
        txt = ('To nie jest ten sam plik co w zleceniu (inna suma SHA-256) — może to samo zdjęcie zapisane jeszcze raz. '
               '%d×%d px, orientacja %s z formatem. Pracownia i tak przyjmie wynik, ale sprawdź, czy to właściwe zdjęcie.'
               % (w, h, 'zgodna' if zgodna else 'NIEZGODNA'))
        ok = False
    print(txt)
    return {'ok': ok, 'sha256': sha, 'szer': w, 'wys': h, 'opis': txt}


def sprawdz_wynik(sciezka, z):
    """Opisuje wynik AI. Niczego w nim nie zmienia. Liczy, ile Odbitki utną przy dopasowaniu do formatu."""
    w, h, fmt, mode = wymiary(sciezka, obrot_exif=False)
    t = z.get('cel_cm') or {}
    uwagi, cel = [], (t.get('w') or 0) / float(t.get('h') or 1)
    r = w / float(h)
    if (r >= 1) != (cel >= 1) and abs(cel - 1) > 0.02 and abs(r - 1) > 0.02:
        uwagi.append('ZŁA ORIENTACJA: format jest %s, a obraz %s. Odbitki ucięłyby dużą część — lepiej wygenerować jeszcze raz w orientacji z formatu.'
                     % ('pionowy' if cel < 1 else 'poziomy', 'pionowy' if r < 1 else 'poziomy'))
    # dopasowanie „cover” jak w Odbitkach: obraz wypełnia format, nadmiar po jednej osi jest ucinany po równo
    if r > cel:
        ciecie = (1 - cel / r) * 100
        gdzie = 'z lewej i prawej'
    else:
        ciecie = (1 - r / cel) * 100
        gdzie = 'z góry i dołu'
    if ciecie >= 0.5:
        uwagi.append('Proporcje %s zamiast %s: przy druku Odbitki utną razem %.1f%% %s (po %.1f%% z każdej strony). Polecenie prosi o 8–10%% zapasu, więc zwykle to wystarczy.'
                     % (ratio_label(w, h), z.get('proporcje'), ciecie, gdzie, ciecie / 2))
    dpi_druku = min(w / (t['w'] / 2.54), h / (t['h'] / 2.54)) if t.get('w') else 0
    if dpi_druku and dpi_druku < MALO_DPI:
        uwagi.append('Mało pikseli na ten format (ok. %d DPI) — odbitka może być mniej ostra.' % dpi_druku)
    if 'A' in mode:
        uwagi.append('Obraz ma przezroczystość — przy druku przezroczyste miejsca będą białe.')
    opis = '%s %d×%d px (%s), ok. %d DPI na %s×%s cm.' % (fmt or 'obraz', w, h, ratio_label(w, h), dpi_druku, _js_num(t.get('w')), _js_num(t.get('h')))
    print(opis + ('\n- ' + '\n- '.join(uwagi) if uwagi else '\nWszystko w porządku.'))
    return {'szer': w, 'wys': h, 'format': fmt, 'dpi_druku': int(dpi_druku), 'ciecie_proc': round(ciecie, 2), 'uwagi': uwagi, 'opis': opis}


def zapisz_wynik(sciezka, z, katalog=None):
    """Kopiuje wynik bajt w bajt pod nazwą do zapisania na Dysku. Nie przekodowuje obrazu."""
    with Image.open(sciezka) as im:
        fmt = (im.format or 'PNG').upper()
    roz = {'JPEG': 'jpg', 'PNG': 'png', 'WEBP': 'webp', 'GIF': 'gif', 'BMP': 'bmp'}.get(fmt, 'png')
    nazwa = nazwa_wyniku(z.get('nazwa'), z.get('comparison_id'), roz)
    cel = os.path.join(katalog or KATALOG, nazwa)
    if os.path.abspath(cel) != os.path.abspath(sciezka):
        shutil.copyfile(sciezka, cel)
    sha = sha256_pliku(cel)
    print('Gotowe do zapisu na Dysku: %s (SHA-256 %s…, bajty bez zmian).' % (nazwa, sha[:12]))
    return cel


# ---------- Odbitki tylko w ChatGPT ----------
def nowe_zlecenie(sciezka, format_id='10x15', nazwa=None):
    """Zlecenie jak z Pracowni, ale zrobione tutaj: format, polecenie, numer porównania."""
    w, h, _, _ = wymiary(sciezka)
    s = ustawienia(w, h, format_id)
    src = sha256_pliku(sciezka)
    hs = settings_hash(s)
    t = {'w': s['format_cm']['szer'], 'h': s['format_cm']['wys']}
    teraz = datetime.datetime.now(datetime.timezone.utc)
    z = Zlecenie({'schema_version': 1, 'typ': 'zlecenie', 'comparison_id': comparison_id(src, hs), 'source_sha256': src,
                  'settings_hash': hs, 'settings': s, 'nazwa': nazwa or os.path.basename(sciezka), 'format': format_txt(t),
                  'created_at': teraz.strftime('%Y-%m-%dT%H:%M:%S.') + '%03dZ' % (teraz.microsecond // 1000),
                  'polecenie': s['polecenie'], 'cel_cm': t, 'docelowo_px': s['docelowo_px'], 'proporcje': s['proporcje'],
                  'zrodlo': sciezka, 'szer_zrodla': w, 'wys_zrodla': h, 'data_exif': data_exif(sciezka), 'wygaslo': False})
    z['nazwa_wyniku'] = nazwa_wyniku(z['nazwa'], z['comparison_id'])
    return z


def _font(px):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf', '/usr/share/fonts/dejavu/DejaVuSansMono-Bold.ttf',
              '/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.isfile(p):
            return ImageFont.truetype(p, px)
    try:
        return ImageFont.load_default(px)
    except TypeError:
        return ImageFont.load_default()


def _data_pl(iso):
    m = re.match(r'^(\d{4})-(\d{2})-(\d{2})', iso or '')
    return '%s.%s.%s' % (m.group(3), m.group(2), m.group(1)) if m else (iso or '')


_KOTWICE = {'tl': (0, 0, 'l', 'a'), 'tc': (.5, 0, 'm', 'a'), 'tr': (1, 0, 'r', 'a'),
            'ml': (0, .5, 'l', 'm'), 'cc': (.5, .5, 'm', 'm'), 'mr': (1, .5, 'r', 'm'),
            'bl': (0, 1, 'l', 'd'), 'bc': (.5, 1, 'm', 'd'), 'br': (1, 1, 'r', 'd')}


def _znak_daty(im, tekst, pozycja='br', kolor='#E3A23E', krycie=90):
    """Jak drawDateStamp() w Odbitkach: data w rogu, z delikatnym cieniem."""
    W, H = im.size
    ax, ay, ha, va = _KOTWICE.get(pozycja, _KOTWICE['br'])
    pad = _js_round(min(W, H) * 0.045)
    fs = max(10, _js_round(min(W, H) * 0.05))
    font = _font(fs)
    x, y = pad + ax * (W - 2 * pad), pad + ay * (H - 2 * pad)
    alfa = max(5, min(100, krycie)) / 100.0
    maska = Image.new('L', (W, H), 0)
    ImageDraw.Draw(maska).text((x, y), tekst, font=font, fill=255, anchor=ha + va)
    l, t, r, b = maska.getbbox() or (0, 0, W, H)
    m = int(fs * 0.6) + 2
    box = (max(0, l - m), max(0, t - m), min(W, r + m), min(H, b + m + int(fs * 0.04) + 1))
    kaw = maska.crop(box)
    cien = Image.new('L', kaw.size, 0)
    cien.paste(kaw, (0, int(round(fs * 0.04))))
    cien = cien.filter(ImageFilter.GaussianBlur(max(0.1, fs * 0.18 / 2)))
    fragment = im.crop(box).convert('RGB')
    fragment.paste(Image.new('RGB', kaw.size, (0, 0, 0)), (0, 0), cien.point(lambda v: int(v * 0.4 * alfa)))
    kol = tuple(int(kolor.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4))
    fragment.paste(Image.new('RGB', kaw.size, kol), (0, 0), kaw.point(lambda v: int(v * alfa)))
    im.paste(fragment, box[:2])


def odbitka(wynik, z, data=None, pozycja='br', kolor='#E3A23E', krycie=90, przesun_x=0.0, przesun_y=0.0, jakosc=97):
    """Plik do druku jak kafelek w Odbitkach: format w cm, pełne DPI (co najmniej 1200 i 8K na dłuższym boku),
    obraz wypełnia format i jest wyśrodkowany (przesun_x/przesun_y od -1 do 1 przesuwają kadr; dodatnie = w prawo/w dół).
    data: None = bez daty, 'exif' = data zrobienia zdjęcia, albo 'RRRR-MM-DD'. Bez automatycznego wyostrzania."""
    t = z.get('cel_cm')
    dpi = safe_dpi(t['w'], t['h'])
    pw, ph = _js_round(t['w'] / 2.54 * dpi), _js_round(t['h'] / 2.54 * dpi)
    with Image.open(wynik) as im0:
        im = im0.convert('RGBA') if 'A' in im0.mode or im0.mode == 'P' else im0.convert('RGB')
    if im.mode == 'RGBA':
        tlo = Image.new('RGB', im.size, (255, 255, 255))
        tlo.paste(im, (0, 0), im)
        im = tlo
    w, h = im.size
    skala = max(pw / float(w), ph / float(h))
    dw, dh = w * skala, h * skala
    dx = (pw - dw) / 2 + max(-1.0, min(1.0, przesun_x)) * (dw - pw) / 2
    dy = (ph - dh) / 2 + max(-1.0, min(1.0, przesun_y)) * (dh - ph) / 2
    box = (max(0.0, -dx / skala), max(0.0, -dy / skala), min(float(w), (pw - dx) / skala), min(float(h), (ph - dy) / skala))
    out = im.resize((pw, ph), Image.LANCZOS, box=box)
    if data == 'exif':
        data = z.get('data_exif') or (data_exif(z['zrodlo']) if z.get('zrodlo') else None)
    if data:
        _znak_daty(out, _data_pl(data), pozycja, kolor, krycie)
    nazwa = 'Odbitka %s – %s%s – %s.jpg' % (_czysta_nazwa(z.get('nazwa'), 60), _js_num(t['w']) + 'x' + _js_num(t['h']),
                                          ' z datą' if data else '', _polska_teraz().strftime('%d.%m.%Y'))
    sciezka, nr = os.path.join(KATALOG, nazwa), 2
    while os.path.exists(sciezka):                      # nie nadpisuje wcześniejszej odbitki
        sciezka = os.path.join(KATALOG, nazwa[:-4] + ' (%d).jpg' % nr)
        nr += 1
    nazwa = os.path.basename(sciezka)
    out.save(sciezka, 'JPEG', quality=jakosc, subsampling=0, dpi=(dpi, dpi))
    print('Odbitka: %s — %d×%d px, %d DPI, %s×%s cm.' % (nazwa, pw, ph, dpi, _js_num(t['w']), _js_num(t['h'])))
    return {'sciezka': sciezka, 'szer': pw, 'wys': ph, 'dpi': dpi, 'w_cm': t['w'], 'h_cm': t['h']}


def biala_ramka(zdjecie, z):
    """Jak whiteFrameDataUrl() w Odbitkach: gdy AI odmówi, zdjęcie bez zmian na białym tle w proporcjach formatu."""
    with Image.open(zdjecie) as im0:
        im = ImageOps.exif_transpose(im0).convert('RGB')
    t = z.get('cel_cm')
    sw, sh = im.size
    R, m = t['w'] / float(t['h']), WHITE_FRAME_MARGIN
    k = min(1.0, 1 / R)
    W = max(sw / (1 - 2 * m * k), sh / (1 / R - 2 * m * k))
    cap = min(8192 / max(W, W / R), math.sqrt(CANVAS_AREA_CAP * 0.9 / (W * W / R)))
    if cap < 1:
        W *= cap
    Wp, Hp = max(16, _js_round(W)), max(16, _js_round(W / R))
    M = m * min(Wp, Hp)
    sc = min((Wp - 2 * M) / sw, (Hp - 2 * M) / sh)
    dw, dh = sw * sc, sh * sc
    c = Image.new('RGB', (Wp, Hp), (255, 255, 255))
    c.paste(im.resize((_js_round(dw), _js_round(dh)), Image.LANCZOS), (_js_round((Wp - dw) / 2), _js_round((Hp - dh) / 2)))
    sciezka = os.path.join(KATALOG, 'Biała ramka – %s.jpg' % _czysta_nazwa(z.get('nazwa'), 80))
    c.save(sciezka, 'JPEG', quality=95)
    print('Biała ramka: %d×%d px (zdjęcie bez zmian, bez AI).' % (Wp, Hp))
    return sciezka


def pdf(odbitki, nazwa=None):
    """PDF „Pojedyncze” jak w Odbitkach: każda odbitka na osobnej stronie w swoim rozmiarze (cm), obraz na całą stronę.
    Obraz trafia do PDF bez ponownej kompresji (ten sam JPEG)."""
    if isinstance(odbitki, dict):
        odbitki = [odbitki]
    nazwa = nazwa or 'Odbitki - %s.pdf' % _polska_teraz().strftime('%d.%m.%Y')
    sciezka = os.path.join(KATALOG, nazwa)
    pt = lambda cm: '%.4f' % (cm / 2.54 * 72)
    n = len(odbitki)
    # obiekty: 1 katalog, 2 strony, 3 opis, potem po 3 na stronę (strona, treść, obraz)
    with open(sciezka, 'wb') as f:
        poz = {}

        def obj(nr, cialo, strumien=None):
            poz[nr] = f.tell()
            f.write(('%d 0 obj\n' % nr).encode())
            f.write(cialo.encode('latin-1'))
            if strumien is not None:
                f.write(b'\nstream\n' + strumien + b'\nendstream')
            f.write(b'\nendobj\n')
        f.write(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
        kids = ' '.join('%d 0 R' % (4 + 3 * i) for i in range(n))
        obj(1, '<< /Type /Catalog /Pages 2 0 R >>')
        obj(2, '<< /Type /Pages /Kids [%s] /Count %d >>' % (kids, n))
        obj(3, '<< /Title (Odbitki) /Producer (Pracownia - ChatGPT %s) >>' % WERSJA.replace('·', '-'))
        for i, o in enumerate(odbitki):
            s, tr, ob = 4 + 3 * i, 5 + 3 * i, 6 + 3 * i
            wpt, hpt = pt(o['w_cm']), pt(o['h_cm'])
            with open(o['sciezka'], 'rb') as g:
                jpg = g.read()
            with Image.open(o['sciezka']) as im:
                iw, ih = im.size
                if im.format != 'JPEG' or im.mode != 'RGB':
                    raise ValueError('PDF przyjmuje odbitki z funkcji odbitka() (JPEG RGB).')
            obj(s, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 %s %s] /Resources << /XObject << /Im0 %d 0 R >> >> /Contents %d 0 R >>' % (wpt, hpt, ob, tr))
            tresc = ('q %s 0 0 %s 0 0 cm /Im0 Do Q' % (wpt, hpt)).encode()
            obj(tr, '<< /Length %d >>' % len(tresc), tresc)
            obj(ob, '<< /Type /XObject /Subtype /Image /Width %d /Height %d /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length %d >>' % (iw, ih, len(jpg)), jpg)
        xref = f.tell()
        ile = 3 + 3 * n
        f.write(('xref\n0 %d\n0000000000 65535 f \n' % (ile + 1)).encode())
        for nr in range(1, ile + 1):
            f.write(('%010d 00000 n \n' % poz[nr]).encode())
        f.write(('trailer\n<< /Size %d /Root 1 0 R /Info 3 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (ile + 1, xref)).encode())
    print('PDF: %s — %d %s.' % (nazwa, n, 'strona' if n == 1 else ('strony' if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14 else 'stron')))
    return sciezka


# Wartości policzone kodem Odbitek (JavaScript z Pracowni 94) — test sprawdza, że ten Python liczy to samo.
_WZORCE = [["10x15",1500,2000,"aaddc0f9a5f539a6ee137a6ff04d6cd30755f0fad391a2fb6ac079cb27a597bb","10×15 cm (pionowo)",1301],["13x18",4032,3024,"9ee5f437045d45b237c2a673a612f761038b3b4d5bf632b56aedb74cdda3d0fa","13×18 cm (poziomo)",1200],["15x15",1080,1080,"288aa6fcf4e6fc9c7da0ae402423807b668229a95cf34321981095c83fab0e49","15×15 cm",1301],["20x30",1200,1601,"8949c7004318750dce7364999580a6055542ca7b66c9b8aa60cf27b26097c492","20×30 cm (pionowo)",1200],["9x13",3000,1000,"0b202f73b94a9eab5ee5f1270dc753b24d7c2df84fc605dd4c02e2cb70a8b44f","9×13 cm (poziomo)",1501],["21x30",640,4000,"a6217f6de5d91450cdcd3311eec1779fec8f97ae7a7106a1be6c748c5590e5e8","21×30 cm (pionowo)",1200]]


def test():
    """Samosprawdzenie po wczytaniu: polecenie, wymagania, format i DPI jak w Odbitkach; odbitka i PDF na obrazie testowym."""
    bledy = []
    for fid, w, h, hs, ftxt, dpi in _WZORCE:
        s = ustawienia(w, h, fid)
        t = {'w': s['format_cm']['szer'], 'h': s['format_cm']['wys']}
        if settings_hash(s) != hs:
            bledy.append('%s %dx%d: inne polecenie/wymagania' % (fid, w, h))
        if format_txt(t) != ftxt or print_dpi(t['w'], t['h']) != dpi:
            bledy.append('%s %dx%d: inny format albo DPI' % (fid, w, h))
    global KATALOG
    stary, KATALOG = KATALOG, os.path.join(KATALOG, '_test_pracowni')
    try:
        os.makedirs(KATALOG, exist_ok=True)
        zrodlo = os.path.join(KATALOG, 'test.jpg')
        Image.new('RGB', (300, 400), (90, 140, 200)).save(zrodlo, 'JPEG', quality=90)
        wynik = os.path.join(KATALOG, 'wynik.png')
        Image.new('RGB', (1024, 1536), (120, 160, 90)).save(wynik, 'PNG')
        z = nowe_zlecenie(zrodlo, '10x15')
        o = odbitka(wynik, z)
        if (o['szer'], o['wys'], o['dpi']) != (5122, 7683, 1301):
            bledy.append('odbitka 10×15 ma %dx%d px (%d DPI) zamiast 5122x7683 (1301 DPI)' % (o['szer'], o['wys'], o['dpi']))
        f = pdf([o], 'test.pdf')
        with open(f, 'rb') as g:
            if not g.read(8).startswith(b'%PDF-1.4') or os.path.getsize(f) < 10000:
                bledy.append('PDF się nie zapisał')
    except Exception as e:
        bledy.append('błąd: %s' % e)
    finally:
        shutil.rmtree(KATALOG, ignore_errors=True)
        KATALOG = stary
    try:
        z_src = zgodnosc_ze_zrodlem()
        if z_src:
            bledy.append('Odbitki w Pracowni zmieniły się: ' + ', '.join(z_src))
    except Exception as e:
        print('Nie sprawdziłem zgodności z kodem Odbitek: %s' % e)
    print(('Wszystko zgodne z Odbitkami (%d przypadków + odbitka i PDF). Pomocnik %s gotowy.' % (len(_WZORCE), WERSJA)) if not bledy
          else 'NIEZGODNE:\n- ' + '\n- '.join(bledy))
    return not bledy


# Odcisk fragmentów kodu Odbitek (Pracownia 95), z których przeniesiono ten pomocnik. Gdy Odbitki w Pracowni
# się zmienią, zgodnosc_ze_zrodlem() powie, które części — wtedy pomocnik trzeba uaktualnić (robi to Claude).
_ODCISK = {"buildPrompt": "62c502f8def9c321", "ratioLabel": "3e49634cc9c629a8", "gcd": "da9d7b299991ba31", "round1": "601ee02723a2fea4", "printDpiFor": "118cbe7ad82cc407", "targetPx": "bb7fd21189e879f5", "orientedTargetCm": "9536256d56451406", "whiteFrameDataUrl": "91ebad654abc9a18", "extractExifDateFromArrayBuffer": "4f8132b00aef3d10", "drawDateStamp": "d72e9ffcd85fc730", "buildTilePortraitCanvas": "2b1085291831c85e", "safeDpiFor": "b1cc45227b9cf098", "formatDatePL": "db066223c3247a7f", "FORMATS": "1314fe42d255cc0b", "DPI": "74be24f37d1d3284", "PRINT_MIN_LONG_PX": "1b9e36235b840bf2", "WHITE_FRAME_MARGIN": "a11452238e0b3e7d", "CANVAS_AREA_CAP": "39e48822e186aeec"}
_FUNKCJE = ['buildPrompt', 'ratioLabel', 'gcd', 'round1', 'printDpiFor', 'targetPx', 'orientedTargetCm', 'whiteFrameDataUrl',
            'extractExifDateFromArrayBuffer', 'drawDateStamp', 'buildTilePortraitCanvas', 'safeDpiFor', 'formatDatePL']
ROZMOWA_PRACOWNI = 'https://claude.ai/chat/d31fbade-79e8-46be-ac81-7ac25163de7f'


def _wytnij_funkcje(kod, nazwa):
    i = kod.find('function ' + nazwa + '(')
    if i < 0:
        return None
    j, d = kod.find('{', i), 0
    for k in range(j, len(kod)):
        if kod[k] == '{':
            d += 1
        elif kod[k] == '}':
            d -= 1
            if d == 0:
                return kod[i:k + 1]
    return None


def zgodnosc_ze_zrodlem(sciezka=None):
    """Porównuje pomocnika z aktualnym kodem Odbitek (plik zrodlo_odbitki.txt z folderu „ChatGPT – pliki projektu”).
    Zwraca listę zmienionych części ([] = wszystko jak w Odbitkach)."""
    if sciezka is None:
        import glob
        k = sorted(glob.glob(os.path.join(KATALOG, '**', 'zrodlo_odbitki*'), recursive=True))
        if not k:
            print('Brak pliku zrodlo_odbitki.txt — dołącz go z folderu „ChatGPT – pliki projektu” na Dysku, żeby sprawdzić zgodność.')
            return None
        sciezka = k[-1]
    with open(sciezka, encoding='utf-8') as f:
        kod = f.read()
    h = lambda t: hashlib.sha256(t.encode('utf-8')).hexdigest()[:16] if t is not None else None
    teraz = {n: h(_wytnij_funkcje(kod, n)) for n in _FUNKCJE}
    i = kod.find('var FORMATS = [')
    teraz['FORMATS'] = h(kod[i:kod.find('];', i) + 2] if i >= 0 else None)
    for c in ('DPI', 'PRINT_MIN_LONG_PX', 'WHITE_FRAME_MARGIN', 'CANVAS_AREA_CAP'):
        m = re.search(r'^[ \t]*var ' + c + r' =.*$', kod, re.M)
        teraz[c] = h(m.group(0).strip() if m else None)
    zmiany = [n for n in _ODCISK if teraz.get(n) != _ODCISK[n]]
    if not zmiany:
        print('Odbitki w Pracowni liczą tak samo jak ten pomocnik (sprawdzone: %d części kodu).' % len(_ODCISK))
    else:
        print('ZMIANA W ODBITKACH: %s. Pomocnik trzeba uaktualnić, zanim zrobisz kolejne odbitki.\n\n'
              'DO WKLEJENIA W CLAUDE — rozmowa: %s\n'
              'Odbitki w Pracowni zmieniły się w: %s. Uaktualnij pomocnika chatgpt/pracownia_chatgpt.py (polecenie dla AI, formaty, DPI) '
              'do nowego kodu Odbitek, uruchom jego test i wgraj na GitHuba; skrypt sam skopiuje go do projektu ChatGPT.'
              % (', '.join(zmiany), ROZMOWA_PRACOWNI, ', '.join(zmiany)))
    return zmiany


def formaty():
    """Lista formatów Odbitek."""
    for fid, a, b, opis in FORMATY:
        print('%-6s %s' % (fid, opis))
    return [f[0] for f in FORMATY]


if __name__ == '__main__':
    print('Pracownia – ChatGPT, pomocnik Odbitek, wersja', WERSJA)
    formaty()
