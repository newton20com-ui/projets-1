const crypto = require("node:crypto"),
  { DateTime } = require("luxon");
const hash = (x) => crypto.createHash("sha256").update(x).digest("hex");
function check(ok, msg = "Données invalides", status = 400) {
  if (!ok) throw Object.assign(new Error(msg), { status });
}
function field(x, max = 100, min = 1) {
  check(
    typeof x === "string" && x.trim().length >= min && x.length <= max,
    "Champ incomplet ou trop long",
  );
  return x.trim();
}
function email(x) {
  x = field(x, 254).toLowerCase();
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x), "Adresse e-mail invalide");
  return x;
}
const zones = Intl.supportedValuesOf("timeZone").concat("UTC");
const cats = {
  Musique: "music",
  Technologie: "cpu",
  Sport: "activity",
  Culture: "palette",
  Entrepreneuriat: "briefcase-business",
  Formation: "graduation-cap",
  Conférence: "mic",
  Communauté: "users",
};
const normalize = (x) =>
  x
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const date = (e, fmt = "ccc d LLL yyyy • HH:mm", key = "starts") =>
  DateTime.fromJSDate(e[key], { zone: e.zone, locale: "fr" }).toFormat(fmt);
function capacity(x) {
  check(/^\d{1,6}$/.test(x) && +x > 0, "Capacité invalide");
  return +x;
}
function eventData(b) {
  const zone = field(b.zone);
  check(
    zones.includes(zone) && Object.hasOwn(cats, b.category),
    "Fuseau ou catégorie invalide",
  );
  const dates = [b.starts, b.ends].map((x) => {
    const d = DateTime.fromFormat(field(x), "yyyy-MM-dd'T'HH:mm", { zone });
    check(
      d.isValid &&
        d.toFormat("yyyy-MM-dd'T'HH:mm") === x &&
        d.getPossibleOffsets().length === 1,
      "Horaire invalide ou ambigu",
    );
    return d.toJSDate();
  });
  check(
    dates[1] > dates[0] && dates[1] > new Date(),
    "La fin doit suivre le début et être à venir.",
  );
  const online = b.mode === "online",
    address = field(b.address, 500);
  if (online)
    check(
      /^https:\/\/[^\s/]+\.[^\s]+$/i.test(address) && URL.canParse(address),
      "Lien HTTPS requis",
    );
  check(
    Array.isArray(b.types) &&
      b.types.length &&
      b.types.length <= 12 &&
      new Set(b.types.map((t) => field(t.name, 60).toLowerCase())).size ===
        b.types.length,
    "Vérifiez les catégories de billets.",
  );
  return [
    field(b.title, 100, 3),
    field(b.description, 5000),
    b.category,
    online ? "En ligne" : field(b.city),
    address,
    online,
    ...dates,
    zone,
    capacity(b.capacity),
    field(b.agenda, 3000),
    field(b.conditions, 2000),
  ];
}
const base = `select e.*,u.name organizer, count(b.id) filter(where b.state!='cancelled')::int booked,count(b.used)::int arrived from events e join users u on e.owner=u.id left join bookings b on b.event=e.id`;
const group = " group by e.id,u.name order by e.starts";
const types = `select t.*,count(b.id) filter(where b.state!='cancelled')::int booked from types t left join bookings b on b.kind=t.id where t.event=$1 group by t.id order by position`;
module.exports = {
  hash,
  check,
  field,
  email,
  zones,
  cats,
  normalize,
  date,
  capacity,
  eventData,
  base,
  group,
  types,
};
