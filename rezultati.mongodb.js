// Izpiše vse rezultate naenkrat (za poročilo). Ničesar ne spreminja.
use("arhiv");

const vsebinske = { $match: { del_govora: { $in: ["NOUN", "PROPN", "ADJ", "VERB"] } } };
const ids = f => db.videoposnetki.find(f).toArray().map(v => v.video_id).sort().join(", ");
const vrstice = [];
const dodaj = (naslov, seznam) => { vrstice.push("### " + naslov); seznam.forEach(x => vrstice.push(x)); };

dodaj("Videi", db.videoposnetki.find().sort({ video_id: 1 }).toArray()
  .map(v => `${v.video_id} | ${v.naslov} | ${v.datum} | ${v.vrsta} | ${v.vir}`));

dodaj("5.1 Top 10 po pogostosti", db.besede.aggregate([
  vsebinske,
  { $group: { _id: { v: "$video_id", l: "$lema" }, n: { $sum: 1 } } },
  { $sort: { "_id.v": 1, n: -1, "_id.l": 1 } },
  { $group: { _id: "$_id.v", b: { $push: { l: "$_id.l", n: "$n" } } } },
  { $sort: { _id: 1 } }
]).toArray().map(d => d._id + ": " + d.b.slice(0, 10).map(x => `${x.l} (${x.n})`).join(", ")));

dodaj("5.2 TF-IDF", db.analize.find().sort({ video_id: 1 }).toArray()
  .map(a => a.video_id + ": " + a.kljucne_besede.map(k => `${k.beseda} (${k.ocena.toFixed(4)})`).join(", ")));

dodaj("5.4 Besedne vrste", db.besede.aggregate([
  { $group: { _id: { v: "$video_id", t: "$del_govora" }, n: { $sum: 1 } } },
  { $sort: { "_id.v": 1, n: -1 } },
  { $group: { _id: "$_id.v", b: { $push: { t: "$_id.t", n: "$n" } } } },
  { $sort: { _id: 1 } }
]).toArray().map(d => d._id + ": " + d.b.map(x => `${x.t} ${x.n}`).join(", ")));

dodaj("5.4 Dolžina stavkov", db.stavki.aggregate([
  { $group: { _id: "$video_id", p: { $avg: "$stevilo_besed" }, m: { $max: "$stevilo_besed" }, n: { $sum: 1 } } },
  { $sort: { _id: 1 } }
]).toArray().map(d => `${d._id}: povprečje ${d.p.toFixed(1)}, najdaljši ${d.m}, stavkov ${d.n}`));

dodaj("7 Leme v vseh štirih", db.besede.aggregate([
  vsebinske,
  { $group: { _id: "$lema", v: { $addToSet: "$video_id" }, n: { $sum: 1 } } },
  { $match: { v: { $size: 4 } } },
  { $sort: { n: -1 } },
  { $limit: 15 }
]).toArray().map(d => `${d._id} (${d.n})`));

// skupnih prvih 50 besed po TF-IDF bi bilo preohlapno, zato primerjamo vse leme po parih
const leme = {};
db.besede.aggregate([vsebinske, { $group: { _id: "$video_id", l: { $addToSet: "$lema" } } }])
  .toArray().forEach(d => { leme[d._id] = new Set(d.l); });
const kb = {};
db.analize.find().toArray().forEach(a => { kb[a.video_id] = a.kljucne_besede.map(k => k.beseda); });
const pari = [];
const v = ["v01", "v02", "v03", "v04"];
for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
  const a = v[i], b = v[j];
  const skupneKb = kb[a].filter(x => kb[b].includes(x));
  const skupneLeme = [...leme[a]].filter(x => leme[b].has(x)).length;
  const unija = leme[a].size + leme[b].size - skupneLeme;
  pari.push(`${a}-${b}: skupne ključne [${skupneKb.join(", ")}], skupnih lem ${skupneLeme}, Jaccard ${(skupneLeme / unija).toFixed(3)}`);
}
dodaj("7 Primerjava parov", pari);

const ref = db.videoposnetki.findOne({ video_id: "v01" });
dodaj("8 Iskanja", [
  "1) tema poplave: " + ids({ teme: "poplave" }),
  "2) obnova/suša/štab: " + ids({ kljucne_besede: { $in: ["obnova", "suša", "štab"] } }),
  "3) skupne ključne z v01: " + ids({ video_id: { $ne: "v01" }, kljucne_besede: { $in: ref.kljucne_besede } }),
  "4) poplave 2023-2024: " + ids({ teme: "poplave", datum: { $gte: "2023-08-01", $lte: "2024-12-31" } }),
  "5) dokumentarci o podnebju: " + ids({ vrsta: "dokumentarni film", teme: "podnebne spremembe" })
]);

vrstice.join("\n");
