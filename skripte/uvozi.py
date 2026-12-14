"""Uvozi besede_v0*.json in stavki_v0*.json v MongoDB Atlas (baza arhiv).

Zbirki besede in stavki najprej izprazni, zato se ob ponovnem zagonu nič ne podvoji.
"""
import json
from getpass import getpass
from pathlib import Path
from urllib.parse import quote_plus

from pymongo import MongoClient

mapa = Path(__file__).parent
uri = input("Prilepi connection string in pritisni Enter: ").strip().strip('"')
if "<db_password>" in uri:
    geslo = getpass("Geslo uporabnika baze (med tipkanjem se ne vidi): ")
    uri = uri.replace("<db_password>", quote_plus(geslo))

db = MongoClient(uri)["arhiv"]

for zbirka in ("besede", "stavki"):
    dokumenti = []
    for i in range(1, 5):
        pot = mapa / f"{zbirka}_v0{i}.json"
        dokumenti += json.loads(pot.read_text(encoding="utf-8"))
    db[zbirka].drop()
    db[zbirka].insert_many(dokumenti)
    print(f"{zbirka}: {db[zbirka].count_documents({})} dokumentov")
