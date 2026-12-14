"""Popravi datuma v03 in v04 ter izvozi zbirki videoposnetki in analize v JSON.

Zagon:  python izvozi.py
"""
from getpass import getpass
from pathlib import Path

from bson import json_util
from pymongo import MongoClient

DATUMI = {"v03": "2024-08-22", "v04": "2022-09-09"}


def main():
    uri = input("Prilepi connection string: ").strip()
    if "<db_password>" in uri:
        from urllib.parse import quote_plus
        uri = uri.replace("<db_password>", quote_plus(getpass("Geslo uporabnika baze: ")))

    db = MongoClient(uri)["arhiv"]
    for video_id, datum in DATUMI.items():
        db.videoposnetki.update_one({"video_id": video_id}, {"$set": {"datum": datum}})

    for ime in ("videoposnetki", "analize"):
        dokumenti = list(db[ime].find().sort("video_id", 1))
        Path(f"{ime}.json").write_text(
            json_util.dumps(dokumenti, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"{ime}.json: {len(dokumenti)} dokumentov")

    najdeni = db.videoposnetki.find(
        {"teme": "poplave", "datum": {"$gte": "2023-08-01", "$lte": "2024-12-31"}})
    print("Iskanje po temi in obdobju:", ", ".join(sorted(d["video_id"] for d in najdeni)))


if __name__ == "__main__":
    main()
