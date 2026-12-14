# Vsebinska analiza videoposnetkov z MongoDB

Seminarska naloga. Iz govora štirih videoposnetkov o vodi, vremenu in poplavah sem pripravil prepise, jih lematiziral ter v MongoDB Atlas z agregacijskimi cevovodi (TF-IDF) določil ključne besede in teme.

## Videoposnetki

| ID | Naslov | Vrsta | Vir |
|----|--------|-------|-----|
| v01 | [Poplave Medvode 2023](https://www.youtube.com/watch?v=-fdU5SZtj4A) | poročilo | Televizija Medvode |
| v02 | [Leto dni po poplavah](https://365.rtvslo.si/arhiv/tv-informativni/175064096) | poročilo | RTV Slovenija |
| v03 | [Za stopinjo preveč](https://365.rtvslo.si/arhiv/dokumentarni-filmi-in-oddaje-izobrazevalni-program/174586246) | dokumentarni film | RTV Slovenija |
| v04 | [Dva vodika, en kisik](https://365.rtvslo.si/arhiv/dokumentarni-filmi-in-oddaje-izobrazevalni-program/174476808) | dokumentarni film | RTV Slovenija |

## Postopek

1. Prepis govora: Subtitle Edit (Faster Whisper, large-v3-turbo)
2. Lematizacija: Python in classla
3. Uvoz v MongoDB Atlas: pymongo
4. Analiza: agregacijski cevovodi, TF-IDF, iskanje po vsebini

## Datoteke

| Datoteka | Vsebina |
|----------|---------|
| `Seminarska_MongoDB_GitHub.docx` | poročilo z rezultati |
| `prepisi/` | prepisi (SRT, TXT, CSV) |
| `skripte/lematizacija.py` | lematizacija prepisov |
| `skripte/uvozi.py`, `skripte/izvozi.py` | uvoz v bazo in izvoz iz nje |
| `poizvedbe/poizvedbe.mongodb.js` | poizvedbe in cevovodi |
| `poizvedbe/rezultati.mongodb.js` | izpis vseh rezultatov |
| `podatki/besede_*.json`, `podatki/stavki_*.json` | besede in stavki za uvoz |
| `izvoz/videoposnetki.json`, `izvoz/analize.json` | izvoz zbirk |

## Glavne ugotovitve

- TF-IDF videoposnetke opiše bolje kot gola pogostost besed.
- Nobena dva videa nimata skupne besede med desetimi ključnimi.
- Po celotnem besedišču sta si najbolj podobni obe poročili.
