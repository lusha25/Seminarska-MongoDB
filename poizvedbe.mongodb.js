// Seminarska: vsebinska analiza videoposnetkov (MongoDB Atlas, VS Code Playground)
// Poganjaj po blokih, po vrsti od 1 naprej.
use("arhiv");

// ---------- 1. Zbirka videoposnetki ----------
// Datumi so v obliki LLLL-MM-DD, da deluje iskanje po obdobju.
db.videoposnetki.drop();
db.videoposnetki.insertMany([
  { video_id: "v01", naslov: "Poplave Medvode 2023 (izredna oddaja)", datum: "2023-08-05",
    vrsta: "poročilo", vir: "Televizija Medvode",
    povezava: "https://www.youtube.com/watch?v=-fdU5SZtj4A",
    opis: "Izredna oddaja o najhujši poplavi v občini Medvode." },
  { video_id: "v02", naslov: "Leto dni po poplavah, informativna oddaja", datum: "2024-08-05",
    vrsta: "poročilo", vir: "RTV Slovenija",
    povezava: "https://365.rtvslo.si/arhiv/tv-informativni/175064096",
    opis: "Kaj je bilo v letu dni narejenega in kako poteka sanacija." },
  { video_id: "v03", naslov: "Za stopinjo preveč", datum: "2024-08-22",
    vrsta: "dokumentarni film", vir: "RTV Slovenija",
    povezava: "https://365.rtvslo.si/arhiv/dokumentarni-filmi-in-oddaje-izobrazevalni-program/174586246",
    opis: "Podnebne spremembe in nenadni vremenski pojavi v Sloveniji." },
  { video_id: "v04", naslov: "Dva vodika, en kisik", datum: "2022-09-09",
    vrsta: "dokumentarni film", vir: "RTV Slovenija",
    povezava: "https://365.rtvslo.si/arhiv/dokumentarni-filmi-in-oddaje-izobrazevalni-program/174476808",
    opis: "Voda kot življenjski prostor in vir: onesnaževanje, jamske živali in rimski vodovod." }
]);

// ---------- 2. Uvoz besed in stavkov ----------
// Uvoz s skripto uvozi.py (pymongo, insert_many):
//   besede_v01..v04.json -> zbirka "besede"
//   stavki_v01..v04.json -> zbirka "stavki"
db.besede.find().limit(5);
db.besede.aggregate([{ $group: { _id: "$video_id", stevilo: { $sum: 1 } } }, { $sort: { _id: 1 } }]);

// ---------- 3. Deset najpogostejših lem na video (5.1) ----------
db.besede.aggregate([
  { $match: { del_govora: { $in: ["NOUN", "PROPN", "ADJ", "VERB"] } } },
  { $group: { _id: { video: "$video_id", lema: "$lema" }, n: { $sum: 1 } } },
  { $sort: { "_id.video": 1, n: -1, "_id.lema": 1 } },
  { $group: { _id: "$_id.video", besede: { $push: { lema: "$_id.lema", n: "$n" } } } },
  { $project: { _id: 0, video_id: "$_id", top10: { $slice: ["$besede", 10] } } },
  { $sort: { video_id: 1 } }
]);

// ---------- 4. TF-IDF in shranjevanje v analize (5.2, 6) ----------
// TF = pojavitve leme / vse vsebinske besede videa, IDF = ln(4 / df)
db.analize.drop();
db.besede.aggregate([
  { $match: { del_govora: { $in: ["NOUN", "PROPN", "ADJ", "VERB"] } } },
  { $group: { _id: { video: "$video_id", lema: "$lema" }, n: { $sum: 1 } } },
  // skupno število vsebinskih besed v videu
  { $group: { _id: "$_id.video", skupaj: { $sum: "$n" },
              besede: { $push: { lema: "$_id.lema", n: "$n" } } } },
  { $unwind: "$besede" },
  // df = v koliko videih se lema pojavi
  { $group: { _id: "$besede.lema", df: { $sum: 1 },
              videi: { $push: { video: "$_id", n: "$besede.n", skupaj: "$skupaj" } } } },
  { $unwind: "$videi" },
  { $project: { _id: 0, video_id: "$videi.video", lema: "$_id",
                ocena: { $multiply: [
                  { $divide: ["$videi.n", "$videi.skupaj"] },
                  { $ln: { $divide: [4, "$df"] } } ] } } },
  { $sort: { video_id: 1, ocena: -1, lema: 1 } },
  { $group: { _id: "$video_id", vse: { $push: { beseda: "$lema", ocena: "$ocena" } } } },
  { $project: { _id: 0, video_id: "$_id", metoda: { $literal: "TF-IDF" },
                kljucne_besede: { $slice: ["$vse", 10] }, teme: { $literal: [] } } },
  { $merge: { into: "analize" } }
]);
db.analize.find().sort({ video_id: 1 });

// ---------- 5. Teme (5.3), določene po pregledu ključnih besed ----------
const teme = {
  v01: ["poplave", "reševanje in civilna zaščita"],
  v02: ["poplave", "obnova po poplavah"],
  v03: ["podnebne spremembe", "suša", "poplave"],
  v04: ["voda", "onesnaževanje okolja", "jamsko življenje"]
};
for (const [id, t] of Object.entries(teme)) {
  db.analize.updateOne({ video_id: id }, { $set: { teme: t } });
}
// ključne besede in teme prepiši v videoposnetke
db.analize.find().toArray().forEach(a => {
  db.videoposnetki.updateOne(
    { video_id: a.video_id },
    { $set: { kljucne_besede: a.kljucne_besede.map(k => k.beseda), teme: a.teme } });
});

// ---------- 6. Ostale analize (5.4) ----------
// besedne vrste po videih
db.besede.aggregate([
  { $group: { _id: { video: "$video_id", vrsta: "$del_govora" }, n: { $sum: 1 } } },
  { $sort: { "_id.video": 1, n: -1 } }
]);
// povprečna dolžina stavka po vrsti videa
db.stavki.aggregate([
  { $group: { _id: "$tip_teksta", povprecje: { $avg: "$stevilo_besed" },
              najdaljsi: { $max: "$stevilo_besed" }, stavkov: { $sum: 1 } } },
  { $project: { povprecje: { $round: ["$povprecje", 1] }, najdaljsi: 1, stavkov: 1 } },
  { $sort: { povprecje: -1 } }
]);

// ---------- 7. Primerjava (7) ----------
// leme, ki so v vseh štirih videih
db.besede.aggregate([
  { $match: { del_govora: { $in: ["NOUN", "PROPN", "ADJ", "VERB"] } } },
  { $group: { _id: "$lema", videi: { $addToSet: "$video_id" }, n: { $sum: 1 } } },
  { $match: { videi: { $size: 4 } } },
  { $sort: { n: -1 } },
  { $limit: 15 }
]);
// skupne ključne besede po parih videov
db.videoposnetki.aggregate([
  { $lookup: { from: "videoposnetki", pipeline: [], as: "drugi" } },
  { $unwind: "$drugi" },
  { $match: { $expr: { $lt: ["$video_id", "$drugi.video_id"] } } },
  { $project: { _id: 0, a: "$video_id", b: "$drugi.video_id",
                skupne: { $setIntersection: ["$kljucne_besede", "$drugi.kljucne_besede"] } } },
  { $project: { a: 1, b: 1, skupne: 1, stevilo: { $size: "$skupne" } } },
  { $sort: { stevilo: -1 } }
]);
// besede, značilne samo za en video
db.analize.aggregate([
  { $unwind: "$kljucne_besede" },
  { $group: { _id: "$kljucne_besede.beseda", videi: { $addToSet: "$video_id" } } },
  { $match: { videi: { $size: 1 } } },
  { $unwind: "$videi" },
  { $group: { _id: "$videi", samo_tu: { $push: "$_id" } } },
  { $sort: { _id: 1 } }
]);

// ---------- 8. Iskanje po vsebini (8) ----------
// 1) videi o poplavah
db.videoposnetki.find({ teme: "poplave" });
// 2) vsaj ena od izbranih ključnih besed
db.videoposnetki.find({ kljucne_besede: { $in: ["obnova", "suša", "štab"] } });
// 3) skupne ključne besede z v01
const ref = db.videoposnetki.findOne({ video_id: "v01" });
db.videoposnetki.find({ video_id: { $ne: "v01" },
                        kljucne_besede: { $in: ref.kljucne_besede || [] } });
// 4) tema in obdobje
db.videoposnetki.find({ teme: "poplave", datum: { $gte: "2023-08-01", $lte: "2024-12-31" } });
// 5) vrsta in tema
db.videoposnetki.find({ vrsta: "dokumentarni film", teme: "podnebne spremembe" });
