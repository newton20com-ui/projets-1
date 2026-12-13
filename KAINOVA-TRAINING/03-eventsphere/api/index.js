const express = require("express"),
  app = express(),
  path = require("node:path"),
  crypto = require("node:crypto"),
  sharp = require("sharp"),
  QR = require("qrcode");
const {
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
} = require("../domain");
const pool = new (require("pg").Pool)({
  connectionString: process.env.DATABASE_URL?.replace("sslmode=require", "sslmode=verify-full"),
  max: 4,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 5000,
});
pool.on("error", () => console.error("Connexion PostgreSQL interrompue"));
const rows = async (s, a) => (await pool.query(s, a)).rows;
const secret = () => crypto.randomBytes(32).toString("hex");
const derive = (p, s) =>
  require("node:util").promisify(crypto.scrypt)(p, s, 64, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 160 * 1024 * 1024,
  });
const icons = require("../icons.json");
const icon = (k) => icons[k] || "";
app.engine("ejs", require("ejs").renderFile);
app.set("views", path.join(__dirname, "../views")).set("view engine", "ejs");
app.use(
  require("helmet")({
    referrerPolicy: { policy: "no-referrer" },
    contentSecurityPolicy: {
      directives: {
        "img-src": ["'self'", "data:", "blob:"],
        "worker-src": ["'self'", "blob:"],
        "upgrade-insecure-requests": null,
        "form-action": ["'self'"],
        "frame-ancestors": ["'none'"],
      },
    },
  }),
);
app.use(express.static(path.join(__dirname, "../public"), { index: false }));
app.use((req, res, next) => {
  res.set({
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
    "Permissions-Policy": "camera=(self), microphone=()",
  });
  next();
});
app.get("/photo/:id", async (req, res) => {
  check(/^[a-f0-9-]{36}$/.test(req.params.id), "Image absente", 404);
  const [img] = await rows("select content from images where id=$1", [
    req.params.id,
  ]);
  check(img, "Image absente", 404);
  res.type("webp").send(img.content);
});
app.use(express.json({ limit: "3mb" }));
app.use(async (req, res, next) => {
  const key = hash(
    req.headers.cookie?.match(/(?:^|; )es=([a-f0-9]{64})/)?.[1] || "",
  );
  const [user] = await rows(
    "select id,name,email from sessions join users on users.id=sessions.uid where key=$1 and expires>now()",
    [key],
  );
  Object.assign(res.locals, {
    key,
    user,
    icon,
    cats,
    date,
    zones,
    normalize,
    events: [],
    e: null,
    items: [],
    people: [],
    team: [],
    history: [],
    title: "Découvrez les événements",
    page: "home",
    q: "",
    category: "",
    city: "",
    day: "",
    msg: "",
  });
  next();
});
const owned = (e, u) =>
  check(u && e && e.owner === u.id, "Accès non autorisé", 403);
const visible = "e.state='live' and e.starts>now()";
const staffSQL = "select 1 from staff where event=$1 and uid=$2";
app.get(
  [
    "/",
    "/decouvrir",
    "/evenement/:slug",
    "/connexion",
    "/espace",
    "/nouveau",
    "/gestion/:slug",
    "/modifier/:slug",
    "/controle/:slug",
    "/export/:slug",
    "/billet",
    "/confidentialite",
    "/technique",
  ],
  async (req, res) => {
    const l = res.locals,
      u = l.user,
      p = req.path.split("/")[1] || "home",
      slug = req.params.slug;
    l.page = p;
    if (["home", "decouvrir", "evenement"].includes(p)) {
      res.removeHeader("X-Robots-Tag");
      if (slug) {
        const [e] = await rows(
          base + " where e.slug=$1 and e.state='live'" + group,
          [slug],
        );
        check(e, "Événement indisponible", 404);
        l.e = e;
        l.title = e.title;
        l.items = await rows(types, [e.id]);
        if (e.demo) res.set("X-Robots-Tag", "noindex");
      } else {
        for (const k of ["q", "category", "city", "day"])
          l[k] = String(req.query[k] || "").slice(0, 100);
        l.events = await rows(base + " where " + visible + group);
        l.cities = [...new Set(l.events.map((e) => e.city))];
        if (p === "decouvrir") {
          l.title = "Découvrir";
          l.events = l.events.filter(
            (e) =>
              normalize(
                [e.title, e.description, e.city, e.category, e.organizer].join(
                  " ",
                ),
              ).includes(normalize(l.q.trim())) &&
              (!l.city || e.city === l.city) &&
              (!l.category || e.category === l.category) &&
              (!l.day || date(e, "yyyy-MM-dd") === l.day),
          );
        }
      }
    } else if (["billet", "connexion", "confidentialite"].includes(p)) {
      l.title = {
        billet: "Mon billet",
        connexion: "Connexion",
        confidentialite: "Confidentialité",
      }[p];
    } else {
      if (!u) return res.redirect("/connexion");
      if (p === "technique") {
        check(u.id === process.env.ADMIN_ID, "Accès refusé", 403);
        return res.json(
          (
            await rows("select count(*) as events,now() as db_time from events")
          )[0],
        );
      }
      if (p === "espace") {
        l.title = "Mon espace";
        l.events = await rows(base + " where e.owner=$1" + group, [u.id]);
        l.team = await rows(
          "select e.* from events e join staff s on s.event=e.id where uid=$1 and state='live'",
          [u.id],
        );
      } else if (p === "nouveau") {
        l.title = "Créer un événement";
      } else {
        const [e] = await rows(base + " where e.slug=$1" + group, [slug]);
        check(e, "Événement introuvable", 404);
        l.e = e;
        l.title = e.title;
        if (p === "controle") {
          check(
            e.owner === u.id || (await rows(staffSQL, [e.id, u.id])).length,
            "Accès non autorisé",
            403,
          );
          check(e.state === "live" && e.ends > new Date(), "Contrôle fermé");
          l.history = await rows(
            "select ref,used from bookings where event=$1 and used is not null order by used desc limit 8",
            [e.id],
          );
        } else {
          owned(e, u);
          l.items = await rows(types, [e.id]);
          if (p !== "modifier")
            l.people = await rows(
              "select b.id,b.name,b.email,b.created,b.state,b.ref,b.used,t.name kind from bookings b join types t on b.kind=t.id where b.event=$1 order by b.created desc",
              [e.id],
            );
          if (p === "export") {
            const csv = (x) =>
              '"' +
              (/^[\s]*[=+@-]/.test(x) ? "'" : "") +
              String(x).replaceAll('"', '""') +
              '"';
            return res
              .attachment("inscriptions.csv")
              .type("text/csv")
              .send(
                "\ufeffNom;Email;Référence;Catégorie;État;Inscription UTC;Entrée UTC\r\n" +
                  l.people
                    .map((b) =>
                      [
                        b.name,
                        b.email,
                        b.ref,
                        b.kind,
                        b.state,
                        b.created.toISOString(),
                        b.used?.toISOString() || "",
                      ]
                        .map(csv)
                        .join(";"),
                    )
                    .join("\r\n"),
              );
          }
          l.team = await rows(
            "select u.id,u.name,u.email from staff s join users u on u.id=s.uid where s.event=$1",
            [e.id],
          );
        }
      }
    }
    res.render("page");
  },
);
async function throttle(req, op) {
  const ip =
    (process.env.VERCEL
      ? req.headers["x-vercel-forwarded-for"] || req.headers["x-forwarded-for"]
      : req.ip) || "shared";
  const [r] = await rows(
    `insert into limits values($1,1,now()+interval '5 minutes') on conflict(key) do update set hits=case when limits.expires<now() then 1 else limits.hits+1 end,expires=case when limits.expires<now() then now()+interval '5 minutes' else limits.expires end returning hits`,
    [hash(ip + op)],
  );
  check(
    r.hits <= (op === "auth" ? 20 : op === "scan" ? 600 : 90),
    "Trop de tentatives. Réessayez dans cinq minutes.",
    429,
  );
  if (Math.random() < 0.04) {
    await rows("delete from limits where expires<now()");
    await rows("delete from sessions where expires<now()");
  }
}
app.post("/action/:op", async (req, res) => {
  const op = req.params.op,
    b = req.body,
    u = res.locals.user;
  check(
    req.is("application/json") &&
      req.headers["x-es"] === "1" &&
      (!req.headers.origin ||
        req.headers.origin ===
          (process.env.VERCEL ? "https" : "http") + "://" + req.headers.host) &&
      b &&
      typeof b === "object",
    "Requête refusée",
    403,
  );
  await throttle(req, op);
  if (op === "logout") {
    await rows("delete from sessions where key=$1", [res.locals.key]);
    res.clearCookie("es");
    return res.json({ go: "/" });
  }
  if (op === "auth") {
    const mail = email(b.email),
      p = b.password;
    check(
      typeof p === "string" && p.length >= 12 && p.length <= 128,
      "Utilisez de 12 à 128 caractères.",
    );
    let id;
    if (b.signup) {
      const salt = secret(),
        password = salt + ":" + (await derive(p, salt)).toString("hex");
      id = (
        await rows(
          "insert into users(name,email,password) values($1,$2,$3) returning id",
          [field(b.name, 80), mail, password],
        )
      )[0].id;
    } else {
      const [account] = await rows(
        "select id,password from users where email=$1",
        [mail],
      );
      const [s, v] = (account?.password || secret() + ":").split(":"),
        result = await derive(p, s);
      check(
        account && crypto.timingSafeEqual(result, Buffer.from(v, "hex")),
        "Adresse ou mot de passe incorrect.",
        401,
      );
      id = account.id;
    }
    const token = secret();
    await rows("insert into sessions values($1,$2,now()+interval '12 hours')", [
      hash(token),
      id,
    ]);
    res.cookie("es", token, {
      httpOnly: true,
      secure: !!process.env.VERCEL || process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 43200000,
    });
    return res.json({ go: "/espace" });
  }
  if (op === "ticket") {
    const [a] = await rows(
      `select b.name,b.ref,b.state,b.used,t.name kind,e.title,e.address,e.city,e.starts,e.ends,e.zone,e.state status,e.demo,e.conditions from bookings b join events e on e.id=b.event join types t on t.id=b.kind where b.request=$1`,
      [hash(field(b.key, 64, 64))],
    );
    check(a, "Lien privé invalide ou révoqué", 404);
    if (a.ends <= new Date() && a.state === "valid") a.state = "expired";
    return res.json({
      ...a,
      when: date(a),
      qr:
        a.state === "valid"
          ? await QR.toDataURL(hash("qr" + b.key), {
              width: 300,
              errorCorrectionLevel: "M",
            })
          : null,
    });
  }
  if (!["reserve", "cancel"].includes(op))
    check(u, "Session expirée. Reconnectez-vous.", 401);
  let data, image;
  if (op === "save") {
    data = eventData(b);
    if (b.image) {
      check(
        /^data:image\/(webp|jpeg|png);base64,/.test(b.image),
        "Format image invalide",
      );
      try {
        image = await sharp(Buffer.from(b.image.split(",")[1], "base64"), {
          limitInputPixels: 20000000,
        })
          .rotate()
          .resize(1400, 900, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer();
      } catch {
        check(false, "Image illisible ou trop grande");
      }
    }
  }
  const c = await pool.connect();
  const query = async (s, a) => (await c.query(s, a)).rows,
    one = async (s, a) => (await query(s, a))[0];
  try {
    await c.query("begin");
    const run = async () => {
      let e;
      if (op === "cancel" && b.key)
        e = await one(
          "select e.* from events e join bookings b on b.event=e.id where b.request=$1 for update of e",
          [hash(field(b.key, 64, 64))],
        );
      else if (b.slug)
        e = await one("select * from events where slug=$1 for update", [
          field(b.slug, 150),
        ]);
      check(
        e || (op === "save" && !b.slug),
        "Événement ou billet introuvable",
        404,
      );
      const audit = (action, id = null) =>
        query(
          "insert into logs(actor,event,booking,action) values($1,$2,$3,$4)",
          [u?.id, e.id, id, action],
        );
      if (op === "reserve") {
        const name = field(b.name, 100, 2),
          mail = email(b.email),
          key = field(b.key, 64, 64);
        check(
          (b.consent === true || b.consent === "on") &&
            /^[a-f0-9]{64}$/.test(key),
          "Consentement ou clé manquante",
        );
        const request = hash(key);
        const existing = await one("select * from bookings where request=$1", [
          request,
        ]);
        if (existing) {
          check(
            existing.event === e.id &&
              existing.email === mail &&
              existing.kind === b.kind &&
              existing.name === name,
            "Cette demande a déjà été traitée. Retrouvez votre billet.",
          );
          return { ok: true };
        }
        check(
          e.state === "live" && e.starts > new Date(),
          "Inscriptions fermées",
        );
        const all = await query(types, [e.id]),
          t = all.find((t) => t.id === b.kind);
        check(
          t?.active &&
            t.booked < t.capacity &&
            all.reduce((n, x) => n + x.booked, 0) < e.capacity,
          "Plus de place disponible pour cette catégorie.",
          409,
        );
        const ref = crypto.randomBytes(6).toString("hex").toUpperCase();
        const r = await one(
          "insert into bookings(event,kind,name,email,request,ref,token) values($1,$2,$3,$4,$5,$6,$7) returning id",
          [e.id, t.id, name, mail, request, ref, hash(hash("qr" + key))],
        );
        await audit("reserve", r.id);
        return { ok: true };
      }
      if (op === "scan") {
        check(
          e.owner === u.id || (await one(staffSQL, [e.id, u.id])),
          "Accès non autorisé",
          403,
        );
        check(e.state === "live" && e.ends > new Date(), "Contrôle fermé");
        const code = field(b.code, 150),
          manual = /^[a-f0-9]{12}$/i.test(code);
        const r = await one(
          "select * from bookings where " + (manual ? "ref" : "token") + "=$1",
          [manual ? code.toUpperCase() : hash(code)],
        );
        const error = !r
          ? "Billet inconnu"
          : r.event !== e.id
            ? "Autre événement"
            : r.state === "used"
              ? "Déjà utilisé"
              : r.state === "cancelled"
                ? "Billet annulé"
                : null;
        if (error) {
          await audit(error);
          return { error };
        }
        if (b.preview && manual) return { name: r.name, ref: r.ref };
        const result = await one(
          "update bookings set state='used',used=clock_timestamp() where id=$1 and state='valid' returning used",
          [r.id],
        );
        check(result, "Déjà utilisé", 409);
        await audit("entrée", r.id);
        return {
          ref: r.ref,
          name: r.name,
          used: result.used,
          count: (
            await one(
              "select count(*) from bookings where event=$1 and used is not null",
              [e.id],
            )
          ).count,
        };
      }
      if (op === "cancel") {
        if (!b.key) owned(e, u);
        check(e.state === "live" && e.starts > new Date(), "Annulation fermée");
        const r = await one(
          "update bookings set state='cancelled' where event=$1 and state='valid' and " +
            (b.key ? "request" : "id::text") +
            "=$2 returning id",
          [e.id, b.key ? hash(b.key) : field(b.id)],
        );
        check(r, "Billet utilisé ou déjà annulé");
        await audit("annulation", r.id);
        return { reload: true };
      }
      if (e) owned(e, u);
      if (op === "save") {
        const old = e ? await query(types, [e.id]) : [],
          total = old.reduce((s, t) => s + t.booked, 0);
        check(
          !e || (["draft", "live"].includes(e.state) && e.starts > new Date()),
          "Modification fermée",
        );
        check(
          total <= data[9] &&
            old.every((t) => b.types.some((x) => x.id === t.id)),
          "Capacité insuffisante ou catégorie manquante",
        );
        if (total)
          check(
            [
              e.title,
              e.description,
              e.category,
              e.city,
              e.address,
              e.online,
              e.starts,
              e.ends,
              e.zone,
              e.capacity,
              e.agenda,
              e.conditions,
            ].every(
              (v, i) => [1, 9, 10].includes(i) || String(v) === String(data[i]),
            ),
            "Avec des inscrits, le lieu, les dates, les conditions et le titre sont verrouillés.",
          );
        let src = e?.image;
        if (image)
          src =
            "/photo/" +
            (
              await one("insert into images(content) values($1) returning id", [
                image,
              ])
            ).id;
        check(src, "Ajoutez une couverture.");
        const cols =
          "title,description,category,city,address,online,starts,ends,zone,capacity,agenda,conditions,image";
        if (e)
          await query(
            "update events set (" +
              cols +
              ")=($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13),updated=now() where id=$14",
            [...data, src, e.id],
          );
        else
          e = await one(
            "insert into events(" +
              cols +
              ",owner,slug) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) returning *",
            [
              ...data,
              src,
              u.id,
              normalize(data[0])
                .replace(/[^a-z0-9]+/g, "-")
                .slice(0, 48) +
                "-" +
                crypto.randomUUID().slice(0, 12),
            ],
          );
        for (const [i, t] of b.types.entries()) {
          const args = [
            e.id,
            field(t.name, 60),
            capacity(t.capacity),
            !!t.active,
            i,
          ];
          if (t.id) {
            const prev = old.find((x) => x.id === t.id);
            check(
              prev &&
                prev.booked <= args[2] &&
                (!prev.booked || prev.name === args[1]),
              "Vérifiez le quota et le nom des catégories réservées.",
            );
            await query(
              "update types set name=$2,capacity=$3,active=$4,position=$5 where event=$1 and id=$6",
              [...args, t.id],
            );
          } else
            await query(
              "insert into types(event,name,capacity,active,position) values($1,$2,$3,$4,$5)",
              args,
            );
        }
        await audit("save");
        return { go: "/gestion/" + e.slug };
      }
      if (op === "staff" || op === "revoke") {
        check(e.state === "draft" || e.state === "live", "Événement fermé");
        const person = await one(
          "select id from users where id::text=$1 and email is not null",
          [field(b.uid)],
        );
        check(person && person.id !== u.id, "Code de compte invalide");
        await query(
          op === "staff"
            ? "insert into staff(event,uid) values($1,$2)"
            : "delete from staff where event=$1 and uid=$2",
          [e.id, person.id],
        );
      } else if (op === "state") {
        const next = b.state;
        const booked = await one(
          "select 1 from bookings where event=$1 and state!='cancelled'",
          [e.id],
        );
        check(
          (next === "live" &&
            e.state === "draft" &&
            e.starts > new Date() &&
            (await one("select 1 from types where event=$1 and active", [
              e.id,
            ]))) ||
            (next === "draft" &&
              e.state === "live" &&
              !booked &&
              e.starts > new Date()) ||
            (next === "cancelled" &&
              e.state === "live" &&
              e.ends > new Date()) ||
            (next === "archived" &&
              e.state !== "archived" &&
              (e.ends <= new Date() || e.state !== "live")),
          "Transition impossible. Vérifiez les dates, les inscriptions et les catégories actives.",
        );
        if (next === "cancelled")
          await query(
            "update bookings set state='cancelled' where event=$1 and state='valid'",
            [e.id],
          );
        await query("update events set state=$1,updated=now() where id=$2", [
          next,
          e.id,
        ]);
      } else check(false);
      await audit(op === "state" ? b.state : op);
      return { reload: true };
    };
    const result = await run();
    await c.query("commit");
    res.json(result);
  } catch (err) {
    await c.query("rollback");
    throw err;
  } finally {
    c.release();
  }
});
app.use((req, res, next) =>
  next(Object.assign(new Error("Page introuvable"), { status: 404 })),
);
app.use((err, req, res, next) => {
  const status = err.code === "23505" ? 409 : err.status || 500;
  const msg =
    status === 409 && err.code
      ? "Demande en double. Vérifiez votre inscription ou votre compte."
      : status === 413
        ? "Image trop lourde (2 Mo maximum)"
        : status >= 500
          ? "Service momentanément indisponible. Réessayez."
          : err.type
            ? "Requête illisible"
            : err.message;
  if (status >= 500) console.error("Service", err.code || err.name);
  res.status(status);
  if (req.method === "POST") return res.json({ error: msg });
  res
    .type("html")
    .send(
      '<html lang="fr"><meta name="viewport" content="width=device-width"><meta charset="utf-8"><link rel="stylesheet" href="/style.css"><main><h1>' +
        status +
        "</h1><p>" +
        msg.replaceAll("<", "&lt;") +
        '</p><a class="btn" href="/">Retour à l’accueil</a></main></html>',
    );
});
module.exports = app;
