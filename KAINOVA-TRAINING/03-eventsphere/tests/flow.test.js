const test = require("node:test"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto"),
  fs = require("node:fs");
const base = "http://127.0.0.1:3000",
  key = () => crypto.randomBytes(32).toString("hex");
const get = (url, cookie = "") =>
  fetch(base + url, { headers: { cookie }, redirect: "manual" });
async function act(op, data = {}, cookie = "", status = 200) {
  const r = await fetch(base + "/action/" + op, {
    method: "POST",
    headers: { "content-type": "application/json", "x-es": "1", cookie },
    body: JSON.stringify(data),
  });
  const a = await r.json();
  if (status) assert.equal(r.status, status, op + " " + JSON.stringify(a));
  return { ...a, cookie: r.headers.get("set-cookie")?.split(";")[0] };
}
test("Parcours complet, droits et concurrence PostgreSQL", async () => {
  assert.equal((await get("/espace")).status, 302);
  assert.equal((await get("/espace", "es=" + "a".repeat(64))).status, 302);
  const auth = {
    signup: true,
    email: key() + "@example.org",
    password: key(),
    name: "Test",
  };
  const owner = (await act("auth", auth)).cookie,
    staff = (await act("auth", { ...auth, email: key() + "@example.org" }))
      .cookie;
  const uid = (await (await get("/espace", staff)).text()).match(
    /data-copy="(.{36})"/,
  )[1];
  const start = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
  const form = {
    title: "Séance test",
    city: "Bobo",
    zone: "Africa/Ouagadougou",
    category: "Sport",
    address: "Jardin",
    description: "Parcours",
    agenda: "Bienvenue",
    conditions: "Essai",
    capacity: 2,
    starts: start + "T08:00",
    ends: start + "T09:00",
    types: [
      { name: "Public", capacity: 2, active: true },
      { name: "Club", capacity: 1, active: true },
    ],
    image:
      "data:image/webp;base64," +
      fs.readFileSync("public/img/4.webp", "base64"),
  };
  await act("save", { ...form, ends: form.starts }, owner, 400);
  const { go } = await act("save", form, owner),
    slug = go.split("/").pop(),
    url = "/evenement/" + slug;
  assert.equal((await get(url)).status, 404);
  assert.equal((await get(go, staff)).status, 403);
  assert.equal((await get("/export/" + slug, staff)).status, 403);
  await act("state", { slug, state: "live" }, staff, 403);
  await act("save", { ...form, slug }, staff, 403);
  const edit = await (await get("/modifier/" + slug, owner)).text();
  const types = [...edit.matchAll(/data-id="([^"]+)"/g)].map((x, i) => ({
    ...form.types[i],
    id: x[1],
  }));
  assert.equal(types.length, 2);
  await act(
    "save",
    { ...form, slug, types, image: null, title: "Séance test ajustée" },
    owner,
  );
  const state = (state) => act("state", { slug, state }, owner);
  await state("live");
  await state("draft");
  await state("live");
  const page = await (await get(url)).text();
  assert.ok(page.includes("ajustée"));
  assert.equal((await get(page.match(/src="(\/photo\/[^"]+)/)[1])).status, 200);
  assert.ok(
    (
      await (
        await get("/decouvrir?q=seance&category=Sport&city=Bobo&day=" + start)
      ).text()
    ).includes(slug),
  );
  const first = {
    slug,
    key: key(),
    name: "Jean Test",
    email: "Jean@example.org",
    consent: true,
    kind: types[1].id,
  };
  await act("reserve", { ...first, email: "err" }, "", 400);
  const reserve = (b) => act("reserve", b, "", 0);
  assert.ok(
    (await Promise.all([reserve(first), reserve(first)])).every((a) => a.ok),
  );
  await act(
    "reserve",
    { ...first, kind: types[0].id, email: "jean@example.org", key: key() },
    "",
    409,
  );
  await act(
    "reserve",
    { ...first, email: "another@example.org", key: key() },
    "",
    409,
  );
  const last = [0, 1].map((i) => ({
    ...first,
    email: i + "@example.org",
    key: key(),
    kind: types[0].id,
  }));
  const results = await Promise.all(last.map(reserve));
  assert.equal(results.filter((a) => a.ok).length, 1);
  const second = last[results.findIndex((a) => a.ok)];
  const ticket = (a) => act("ticket", { key: a.key });
  const one = await ticket(first),
    two = await ticket(second);
  assert.ok(one.qr.startsWith("data:image/png"));
  assert.ok(!(await (await get(url)).text()).includes(one.ref));
  assert.ok(
    !(await (await get(url)).text()).includes(first.email.toLowerCase()),
  );
  await act("cancel", { key: first.key });
  assert.equal((await ticket(first)).state, "cancelled");
  await act("reserve", { ...first, key: key() });
  const scan = (code, cookie = staff, status = 200, extra = {}) =>
    act("scan", { slug, code, ...extra }, cookie, status);
  await scan(two.ref, staff, 403);
  await act("staff", { uid, slug }, owner);
  assert.equal((await scan(one.ref)).error, "Billet annulé");
  assert.equal((await scan(key())).error, "Billet inconnu");
  assert.equal(
    (await scan(two.ref, staff, 200, { preview: true })).name,
    second.name,
  );
  const other = (await act("save", form, owner)).go.split("/").pop();
  await act("state", { slug: other, state: "live" }, owner);
  assert.equal(
    (await scan(two.ref, owner, 200, { slug: other })).error,
    "Autre événement",
  );
  const code = require("../domain").hash("qr" + second.key);
  const scans = await Promise.all([scan(code), scan(code, owner)]);
  assert.equal(scans.filter((a) => a.used).length, 1);
  assert.equal(scans.filter((a) => a.error === "Déjà utilisé").length, 1);
  assert.equal((await ticket(second)).state, "used");
  await act("cancel", { key: second.key }, "", 400);
  await act("revoke", { uid, slug }, owner);
  await scan(two.ref, staff, 403);
  assert.ok(
    (await (await get(go, owner)).text()).includes(
      "2 / 2 inscrits · 1 entrées",
    ),
  );
  assert.ok(
    (await (await get("/export/" + slug, owner)).text()).includes(two.ref),
  );
  await state("cancelled");
  await state("archived");
  assert.equal((await get(url)).status, 404);
  await act("logout", {}, owner);
  assert.equal((await get("/espace", owner)).status, 302);
  await act("auth", { ...auth, signup: false });
});
