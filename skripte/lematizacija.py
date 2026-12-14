"""Lematizacija vseh štirih videov naenkrat.

V isti mapi morajo biti datoteke v01.txt, v02.txt, v03.txt, v04.txt
(če .txt ni, skripta prebere .srt). Zagon:  python lematizacija.py
"""
import json
import re
from pathlib import Path

import classla

# Vrsta in vir vsakega videa (popravi, če zamenjaš video)
VIDEI = {
    "v01": {"tip_teksta": "poročilo", "vir": "Televizija Medvode"},
    "v02": {"tip_teksta": "poročilo", "vir": "RTV Slovenija"},
    "v03": {"tip_teksta": "dokumentarni film", "vir": "RTV Slovenija"},
    "v04": {"tip_teksta": "dokumentarni film", "vir": "RTV Slovenija"},
}

STOP_BESEDE = set("""
a ali ampak bi bil bila bile bili bilo biti blizu bo bodo bom bomo boste bova boš
brez če cel cela celo dan danes do dol dva ga gor hoče hočem i in iz ja jaz je ji
jih jim jo ju kaj kam kar kateri katere katerega katerem katero kdaj kdo ker ki
kje kjer ko koli kot krog lahko le lep malo manj med me medtem mi mnogo moj moja
moje mu na nad naj najbolj nam nas naš naša naše ne nek neka neki nekaj ni nikar
nikoli nima nimam nisem niti no ob oba od okoli on ona oni ono osem pa po pod pol
poleg polno ponovno pred prej pri proti ravno razen res s sam sama sami same se
sedaj sem skoraj smo so spet sta ste stran tako tam te tega tej tem težko ti
tista tiste tisti tisto tja to toda tu tudi tvoj tvoja tvoje u v vendar več ves
vsa vse vsi za zato zelo že zdaj čeprav kajti nato potem imeti iti moči morati
ta tak ves nek en eden sicer še
""".split())


def preberi(video_id):
    """Prebere prepis in odstrani zaporedne številke in časovne oznake."""
    pot = Path(f"{video_id}.txt")
    if not pot.exists():
        pot = Path(f"{video_id}.srt")
    if not pot.exists():
        return None

    vrstice = []
    for vrstica in pot.read_text(encoding="utf-8-sig").splitlines():
        vrstica = vrstica.strip()
        if not vrstica or vrstica.isdigit() or "-->" in vrstica:
            continue
        # npr. "28.175000 32.850000 Ta velja ..."
        vrstica = re.sub(r"^\d+[.,]\d+\s+\d+[.,]\d+\s*", "", vrstica)
        vrstica = re.sub(r"<[^>]+>", "", vrstica)
        vrstice.append(vrstica)
    return " ".join(vrstice)


def shrani(ime, podatki):
    with open(ime, "w", encoding="utf-8") as f:
        json.dump(podatki, f, ensure_ascii=False, indent=2)


def main():
    try:
        nlp = classla.Pipeline("sl", processors="tokenize,pos,lemma")
    except Exception:
        classla.download("sl")  # samo ob prvem zagonu
        nlp = classla.Pipeline("sl", processors="tokenize,pos,lemma")

    for video_id, meta in VIDEI.items():
        tekst = preberi(video_id)
        if not tekst:
            print(f"{video_id}: datoteke ni ali je prazna, preskočim.")
            continue

        besede, stavki = [], []
        for s_id, stavek in enumerate(nlp(tekst).sentences, start=1):
            stavki.append({
                "video_id": video_id,
                "sentence_id": s_id,
                "besedilo": stavek.text,
                "stevilo_besed": sum(
                    1 for w in stavek.words if w.upos not in ("PUNCT", "NUM")),
                **meta,
            })
            for t_id, token in enumerate(stavek.tokens, start=1):
                beseda = token.text.strip().lower()
                lema = (token.words[0].lemma or beseda).lower()
                vrsta = token.words[0].upos
                if vrsta in ("PUNCT", "NUM") or re.match(r"^[\W\d_]+$", beseda):
                    continue
                if beseda in STOP_BESEDE or lema in STOP_BESEDE:
                    continue
                besede.append({
                    "video_id": video_id,
                    "sentence_id": s_id,
                    "token_id": t_id,
                    "beseda": beseda,
                    "lema": lema,
                    "del_govora": vrsta,
                    **meta,
                })

        shrani(f"besede_{video_id}.json", besede)
        shrani(f"stavki_{video_id}.json", stavki)
        print(f"{video_id}: {len(stavki)} stavkov, {len(besede)} besed")


if __name__ == "__main__":
    main()
