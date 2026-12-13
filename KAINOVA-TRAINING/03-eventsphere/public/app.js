const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  slug = document.body.dataset.slug;
const notify = (m) => {
  $("#alert").textContent = m;
};
addEventListener("offline", () =>
  notify("Hors connexion. Reconnectez-vous avant de continuer."),
);
addEventListener("online", () => notify(""));
addEventListener("pageshow", (ev) => {
  if (ev.persisted) location.reload();
});
for (let im of all("img")) {
  const fallback = () => {
    if (!im.src.endsWith("/img/9.webp")) im.src = "/img/9.webp";
  };
  im.onerror = fallback;
  if (im.complete && !im.naturalWidth) fallback();
}
async function post(op, data = {}) {
  let resp, a;
  try {
    resp = await fetch("/action/" + op, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-ES": "1" },
      body: JSON.stringify({ ...data, slug }),
      signal: AbortSignal.timeout(20000),
    });
    a = await resp.json();
  } catch {
    throw Error(
      "Réponse serveur indisponible. Vérifiez le réseau et réessayez.",
    );
  }
  if (!resp.ok || a?.error || !a || typeof a !== "object")
    throw Error(a?.error || "Réponse invalide");
  return a;
}
function read(f) {
  return new Promise((resolve, reject) => {
    let r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(Error("Image illisible"));
    r.readAsDataURL(f);
  });
}
let signup = false;
$("#switch")?.addEventListener("click", () => {
  signup = !signup;
  $("#newName").hidden = !signup;
  $("#newName input").required = signup;
  $("#authTitle").textContent = signup ? "Créer un compte" : "Connexion";
  $("form button").textContent = signup ? "Créer mon compte" : "Se connecter";
  $("input[name=password]").autocomplete = signup
    ? "new-password"
    : "current-password";
  $("#switch").textContent = signup ? "J’ai déjà un compte" : "Créer un compte";
});
$("#add")?.addEventListener("click", () => {
  if (all(".kind").length >= 12) return notify("Maximum 12 catégories.");
  const k = $(".kind").cloneNode(true);
  k.dataset.id = "";
  k.querySelector("input").value = "";
  k.querySelector("[type=checkbox]").checked = true;
  const del = document.createElement("button");
  del.type = "button";
  del.className = "danger";
  del.textContent = "Retirer";
  del.onclick = () => k.remove();
  k.append(del);
  $("#types").append(k);
  k.querySelector("input").focus();
});
function bind(el) {
  const form = el.tagName === "FORM",
    button = form ? el.querySelector("button:not([type=button])") : el;
  el.addEventListener(form ? "submit" : "click", async (ev) => {
    ev.preventDefault();
    if (button.disabled || (el.dataset.confirm && !confirm(el.dataset.confirm)))
      return;
    const op = el.dataset.op,
      data = form ? Object.fromEntries(new FormData(el)) : { ...el.dataset };
    const old = button.textContent;
    button.disabled = true;
    button.textContent = "En cours…";
    notify("");
    try {
      if (op === "auth") data.signup = signup;
      if (op === "save") {
        if (data.image.size > 2 * 1024 * 1024)
          throw Error("Image trop lourde (2 Mo maximum)");
        data.image = data.image.size ? await read(data.image) : null;
        data.types = all(".kind").map((k) => {
          let [name, capacity, active] = k.querySelectorAll("input");
          return {
            id: k.dataset.id,
            name: name.value,
            capacity: capacity.value,
            active: active.checked,
          };
        });
      }
      if (op === "reserve") {
        data.key =
          sessionStorage.getItem(slug) ||
          Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
            v.toString(16).padStart(2, "0"),
          ).join("");
        sessionStorage.setItem(slug, data.key);
      }
      if (op === "cancel" && !slug) data.key = location.hash.slice(1);
      const result = await post(op, data);
      if (op === "reserve" && result.ok === true) {
        sessionStorage.removeItem(slug);
        location.assign("/billet#" + data.key);
      } else if (result.go) location.assign(result.go);
      else if (result.reload) location.reload();
      else throw Error("Réponse inattendue, réessayez.");
    } catch (e) {
      notify(e.message);
      button.disabled = false;
      button.textContent = old;
    }
  });
}
all("[data-op]").forEach(bind);
function copy(el) {
  el.onclick = async () => {
    const s = el.dataset.copy === "url" ? location.href : el.dataset.copy;
    try {
      await navigator.clipboard.writeText(s);
      el.textContent = "Copié ✓";
    } catch {
      prompt("Copiez ce texte", s);
    }
  };
}
all("[data-copy]").forEach(copy);
if ($("#find"))
  for (let el of [$("#find"), $("#status")])
    el.oninput = () => {
      const f = (x) =>
        x
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
      for (let r of all("details"))
        r.hidden =
          !f(r.textContent).includes(f($("#find").value)) ||
          (!!$("#status").value && r.dataset.status !== $("#status").value);
      $("#none").hidden = !!$("details:not([hidden])");
    };
const ticket = $("#ticket");
if (ticket) {
  addEventListener("hashchange", () => location.reload());
  try {
    const a = await post("ticket", { key: location.hash.slice(1) });
    if (!a.ref) throw Error("Billet indisponible");
    ticket.textContent = "";
    function add(tag, txt) {
      let el = document.createElement(tag);
      el.textContent = txt;
      ticket.append(el);
      return el;
    }
    add(
      "small",
      a.demo ? "Billet de démonstration" : "EventSphere • Billet gratuit",
    );
    add("h1", a.title);
    add("h3", a.name + " · " + a.kind);
    add("p", a.when + " · " + a.zone);
    if (a.city === "En ligne" && a.qr)
      add("a", "Rejoindre en ligne").href = a.address;
    else add("p", a.city + (a.city === "En ligne" ? "" : " · " + a.address));
    add(
      "strong",
      {
        valid: "Inscription confirmée",
        used: "Déjà utilisé",
        cancelled: "Billet annulé",
        expired: "Billet expiré",
      }[a.state],
    );
    if (a.qr) {
      const img = add("img", "");
      img.src = a.qr;
      img.alt = "QR code à présenter à l’entrée";
    }
    add("h3", a.ref);
    add("p", a.conditions);
    add(
      "p",
      "Enregistrez ce lien privé pour retrouver votre billet. Ne le partagez pas.",
    ).className = "actions";
    const link = add("button", "Copier mon lien privé");
    link.dataset.copy = "url";
    copy(link);
    add("button", "Imprimer / PDF").onclick = () => window.print();
    if (a.qr && Date.parse(a.starts) > Date.now()) {
      const cancel = add("button", "Annuler ma réservation");
      cancel.className = "danger";
      cancel.dataset.op = "cancel";
      cancel.dataset.confirm = "Annuler définitivement ce billet ?";
      bind(cancel);
    }
  } catch (e) {
    ticket.textContent = e.message;
  }
}
if ($("#camera")) {
  const video = $("video"),
    result = $("#result"),
    btn = $("#camera"),
    admit = $("#admit");
  let scanner,
    busy = false,
    ref;
  function show(text, ok = false) {
    result.textContent = text;
    result.className = ok ? "good" : "bad";
  }
  function stop() {
    scanner?.destroy();
    scanner = null;
    video.hidden = true;
    btn.textContent = "Scanner un billet";
  }
  async function verify(code, preview = false) {
    if (busy) return;
    busy = true;
    stop();
    admit.hidden = true;
    result.className = "";
    result.textContent = "Vérification…";
    try {
      if (!preview && !/^[a-f0-9]{64}$/.test(code) && code !== ref)
        throw Error("QR code invalide");
      const a = await post("scan", { code, preview });
      if (!a.ref) throw Error("Réponse invalide");
      if (preview) {
        ref = a.ref;
        show(a.name + " · " + ref + " · À valider", true);
        admit.hidden = false;
      } else if (a.used) {
        show("Entrée enregistrée · " + a.name, true);
        $("#count").textContent = a.count;
        const p = document.createElement("p");
        p.textContent =
          a.ref +
          " · " +
          new Date(a.used).toLocaleTimeString("fr-FR", {
            timeZone: document.body.dataset.zone,
          });
        $("#history").prepend(p);
      } else throw Error("Entrée non confirmée");
    } catch (e) {
      show(e.message);
    } finally {
      busy = false;
    }
  }
  $("#manual").onsubmit = (e) => {
    e.preventDefault();
    verify(e.target.elements.code.value.trim(), true);
  };
  $("#manual input").oninput = () => (admit.hidden = true);
  admit.onclick = () => verify(ref);
  const load = async () => (await import("/vendor/qr-scanner.min.js")).default;
  btn.onclick = async () => {
    if (scanner) return stop();
    admit.hidden = true;
    result.textContent = "";
    btn.disabled = true;
    try {
      const Q = await load();
      video.hidden = false;
      scanner = new Q(video, (x) => verify(x.data), {
        preferredCamera: "environment",
        returnDetailedScanResult: true,
      });
      await scanner.start();
      btn.textContent = "Fermer la caméra";
      result.textContent =
        "Centrez le QR code. En cas de difficulté, saisissez la référence.";
    } catch {
      stop();
      show(
        "Caméra indisponible. Importez une image ou saisissez la référence.",
      );
    } finally {
      btn.disabled = false;
    }
  };
  $("#qrfile").onchange = async (ev) => {
    stop();
    admit.hidden = true;
    try {
      const Q = await load();
      await verify(
        (
          await Q.scanImage(ev.target.files[0], {
            returnDetailedScanResult: true,
          })
        ).data,
      );
    } catch {
      show("QR illisible. Saisissez la référence.");
    }
    ev.target.value = "";
  };
  addEventListener("pagehide", stop);
}
