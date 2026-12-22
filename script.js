/* Lara · Fotografia · comportamento do site */

/* ===== VÍDEOS: versão leve em mobile, 4K no desktop ===== */
if (window.matchMedia("(min-width: 821px) and (hover: hover) and (pointer: fine)").matches) {
  document.querySelectorAll("video[data-desktop-src]").forEach(video => {
    const mobileSrc = video.getAttribute("src");
    video.addEventListener("error", () => { video.src = mobileSrc; }, { once: true });
    video.src = video.dataset.desktopSrc;
  });
}

/* ===== CONFIG: edita aqui textos, categorias e fotos ===== */
/* ASSETS = pasta das imagens. Se os ficheiros ficarem no mesmo servidor do site, usa "Assets/". */

/*const ASSETS = "https://larauerc.com/Assets/";*/

const ASSETS = "Assets/";

/* Nº de fotografias de cada categoria: em "files" abaixo, nums(N).
   Quando acrescentares fotos, aumenta o N dessa categoria.
   Se puseres um número maior do que as fotos que tens, as que faltam
   são escondidas, mas o navegador regista um erro 404 por cada uma.
   Os ficheiros têm de se chamar Music_01.jpg, Music_02.jpg, ... (dois dígitos, .jpg). */

const nums = n => Array.from({ length: n }, (_, i) => i + 1);

const seq = (dir, pre, ns, ext = "jpg") =>
  ns.map(n => `${dir}/${pre}_${String(n).padStart(2, "0")}.${ext}`);

const CONFIG = {
  formEndpoint: "https://formspree.io/f/moedgjad",

  cats: [

    // MÚSICA
    {
      id: "musica",
      title: "Música",
      desc: "",
      cover: "Music/Music_24.jpg",
      files: seq("Music", "Music", nums(40))
    },

    // EVENTOS
    {
      id: "eventos",
      title: "Eventos",
      desc: "",
      cover: "Eventos/Evento_03.jpg",
      files: [
        ...seq("Eventos", "Evento", nums(10)),
        /* Evento_11 a 16 estão guardadas como .jpeg */
        ...seq("Eventos", "Evento", [11, 12, 13, 14, 15, 16], "jpeg")
      ]
    },

    // RETRATOS
    {
      id: "retratos",
      title: "Retratos",
      desc: "",
      cover: "Retratos/Retrato_01.jpg",
      files: seq("Retratos", "Retrato", nums(15))
    },

    // CASAMENTOS
    {
      id: "casamentos",
      title: "Casamentos",
      desc: "",
      cover: "Casamentos/Casamento_02.jpg",
      files: seq("Casamentos", "Casamento", nums(18))
    }

  ]
};

/* Carregar a lista publicada pelo painel; manter a configuração anterior como fallback. */
async function loadPortfolio() {
  try {
    const response = await fetch("portfolio.json", { cache: "no-cache", signal: AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined });
    if (!response.ok) return;
    const data = await response.json();
    const valid = value => typeof value === "string" && /^(Music|Eventos|Retratos|Casamentos)\/[A-Za-z0-9_-]+\.(jpg|jpeg|webp)$/i.test(value);
    if (!Array.isArray(data.cats) || data.cats.length !== CONFIG.cats.length) return;
    const next = CONFIG.cats.map(old => {
      const current = data.cats.find(c => c.id === old.id);
      if (!current || !Array.isArray(current.files) || !current.files.every(valid) ||
        (current.cover !== "" && (!valid(current.cover) || !current.files.includes(current.cover)))) throw Error("Portfólio inválido");
      return {...old, files: current.files, cover: current.cover || ""};
    });
    CONFIG.cats = next;
  } catch (_) { /* O site continua disponível se o manifesto falhar. */ }
}
function preparePortfolio() {
  CONFIG.cats.forEach(c => {
    c.photos = c.files.map((f, i) => ({ src: ASSETS + f, alt: `${c.title}: fotografia ${i + 1}` }));
    c.cover = c.cover ? ASSETS + c.cover : "";
  });
}

const $ = (s, c = document) => c.querySelector(s);

/* ===== HEADER & MENU ===== */

const hd = $("header");
const bg = $(".burger");
const mn = $("#menu");

addEventListener(
  "scroll",
  () => hd.classList.toggle("scrolled", scrollY > 10),
  { passive: true }
);

function setMenu(o) {
  mn.classList.toggle("open", o);

  bg.setAttribute("aria-expanded", o);
  bg.setAttribute("aria-label", o ? "Fechar menu" : "Abrir menu");
}

bg.onclick = () => setMenu(!mn.classList.contains("open"));

mn.addEventListener("click", e => {
  if (e.target.closest("a")) setMenu(false);
});

/* Fechar o menu do telemóvel com Escape */
addEventListener("keydown", e => {
  if (e.key === "Escape" && mn.classList.contains("open")) {
    setMenu(false);
    bg.focus();
  }
});

$("#yr").textContent = new Date().getFullYear();

/* ===== REVEAL ANIMATIONS ===== */

const io = new IntersectionObserver(
  es => {
    es.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add("v");
        io.unobserve(e.target);
      }
    });
  },
  { threshold: 0.12 }
);

document.querySelectorAll(".rv").forEach(el => io.observe(el));

/* ===== ACTIVE NAVIGATION ===== */

const sIo = new IntersectionObserver(
  es => {
    es.forEach(e => {
      if (e.isIntersecting) {
        document.querySelectorAll(".links a:not(.btn)").forEach(a => {
          a.classList.toggle(
            "on",
            a.getAttribute("href") === "#" + e.target.id
          );
        });
      }
    });
  },
  { rootMargin: "-45% 0px -50%" }
);

/* "contacto" é observado para o sublinhado sair de "Sobre mim"
   quando se chega ao formulário. */
["inicio", "portfolio", "videos", "sobre", "contacto"].forEach(id => {
  sIo.observe($("#" + id));
});

/* ===== CATEGORIES & GALLERY ===== */

const catsEl = $("#cats");
const gal = $("#gallery");
const tabs = $("#tabs");
const mas = $("#masonry");

let cur = null;
let items = [];
let idx = 0;

/* Criar automaticamente os cartões e separadores */

function renderCategories() {
CONFIG.cats.forEach(c => {
  /* Cartão da categoria */

  const b = document.createElement("button");

  b.className = "cat rv";
  b.dataset.id = c.id;

  b.innerHTML = `
    <img
      src="${c.cover}"
      alt=""
      loading="lazy"
      width="360"
      height="240"
    >
    <span class="t">
      <h3>${c.title}</h3>
      <p>${c.desc}</p>
      <span class="go">Ver galeria →</span>
    </span>
  `;

  /* Se a capa não existir, fica só o fundo colorido do cartão */
  const coverImg = $("img", b);
  if (!c.cover) coverImg.remove();
  else coverImg.addEventListener("error", () => coverImg.remove());

  b.onclick = () => openCat(c.id, true);

  catsEl.append(b);
  io.observe(b);

  /* Separador da categoria */

  const t = document.createElement("button");

  t.className = "tab";
  t.role = "tab";
  t.dataset.id = c.id;
  t.textContent = c.title;

  t.onclick = () => openCat(c.id);

  tabs.append(t);
});
}
loadPortfolio().finally(() => { preparePortfolio(); renderCategories(); });

/* Esconder uma fotografia que não existe (ficheiro em falta ou com outro nome) */

function dropPhoto(cat, p) {
  const i = cat.photos.indexOf(p);
  if (i === -1) return;

  cat.photos.splice(i, 1);
  if (p.btn) p.btn.remove();

  /* Aviso na consola (só tu vês, os visitantes não) para saberes que ficheiros faltam */
  cat.missing = cat.missing || [];
  cat.missing.push(p.src);

  clearTimeout(cat.timer);
  cat.timer = setTimeout(() => {
    const n = cat.missing.length;
    const ex = cat.missing.slice(0, 5).join(", ");

    console.info(
      `[${cat.title}] ${n} foto(s) não encontrada(s). Primeiras: ${ex}${n > 5 ? ", ..." : ""}`
    );

    cat.missing = [];
  }, 1500);

  if (cur === cat && !cat.photos.length) {
    $("#gdesc").textContent = "Ainda não há fotografias nesta categoria.";
  }
}

/* Abrir categoria */

function openCat(id, scroll) {
  cur = CONFIG.cats.find(c => c.id === id);

  const cat = cur;

  gal.hidden = false;

  tabs.querySelectorAll(".tab").forEach(t => {
    t.setAttribute("aria-selected", t.dataset.id === id);
  });

  $("#gdesc").textContent = cat.photos.length
    ? cat.desc
    : "Ainda não há fotografias nesta categoria.";

  items = cat.photos;
  mas.innerHTML = "";

  /* Criar imagens da galeria */

  items.forEach((p, i) => {
    const b = document.createElement("button");

    b.style.animationDelay = Math.min(i, 15) * 70 + "ms";
    b.setAttribute("aria-label", "Abrir foto " + (i + 1));

    b.innerHTML = `
      <img
        src="${p.src}"
        alt="${p.alt}"
        loading="lazy"
        decoding="async"
      >
    `;

    /* Se a imagem não existir, esconde-a da galeria */
    $("img", b).addEventListener("error", () => dropPhoto(cat, p));

    p.btn = b;

    b.onclick = () => show(items.indexOf(p));

    mas.append(b);
  });

  if (scroll) {
    gal.scrollIntoView({ behavior: "smooth" });
  }
}

/* ===== LIGHTBOX ===== */

const lb = $("#lb");
const lbi = $("#lbimg");

let last = null;
let shown = null;

/* Posição da fotografia que está aberta (muda se alguma for escondida) */

const pos = () => Math.max(items.indexOf(shown), 0);

/* Mostrar fotografia */

function show(i) {
  if (!items.length) {
    close();
    return;
  }

  idx = (i + items.length) % items.length;

  const p = items[idx];

  shown = p;

  lbi.src = p.src;
  lbi.alt = p.alt;

  $("#lbcap").textContent = `${cur.title} · ${idx + 1}/${items.length}`;

  if (!lb.classList.contains("open")) {
    last = document.activeElement;

    lb.classList.add("open");
    document.body.style.overflow = "hidden";

    $(".x", lb).focus();
  }
}

/* Se a foto aberta não existir, salta para a seguinte */

lbi.addEventListener("error", () => {
  if (!shown || !lb.classList.contains("open")) return;

  const i = items.indexOf(shown);

  if (i === -1) {
    show(idx);
    return;
  }

  dropPhoto(cur, shown);
  show(i);
});

/* Fechar lightbox */

function close() {
  lb.classList.remove("open");
  document.body.style.overflow = "";

  last && last.focus();
}

/* Controlos do lightbox */

$(".x", lb).onclick = close;

$(".p", lb).onclick = () => show(pos() - 1);

$(".n", lb).onclick = () => show(pos() + 1);

/* Fechar ao clicar fora da fotografia */

lb.addEventListener("click", e => {
  if (e.target === lb) close();
});

/* Navegação por teclado */

addEventListener("keydown", e => {
  if (!lb.classList.contains("open")) return;

  if (e.key === "Escape") close();

  if (e.key === "ArrowLeft") show(pos() - 1);

  if (e.key === "ArrowRight") show(pos() + 1);
});

/* Swipe no telemóvel */

let sx = 0;

lb.addEventListener(
  "touchstart",
  e => {
    sx = e.touches[0].clientX;
  },
  { passive: true }
);

lb.addEventListener("touchend", e => {
  const d = e.changedTouches[0].clientX - sx;

  if (Math.abs(d) > 50) {
    show(pos() + (d < 0 ? 1 : -1));
  }
});

/* ===== CONTACT FORM ===== */

const form = $("#form");

const msgs = {
  nome: "Indica o teu nome.",
  email: "Indica um email válido.",
  tipo: "Escolhe o tipo de fotografia.",
  descricao: "Conta-me um pouco da tua ideia.",
  rgpd: "É necessário aceitar para enviar."
};

/* Validar campos */

function check(el) {
  const err = el.closest(".f").querySelector(".err");
  const bad = !el.checkValidity();

  el.setAttribute("aria-invalid", bad);

  if (err) {
    err.textContent = bad
      ? msgs[el.name] || "Campo inválido."
      : "";
  }

  return !bad;
}

/* Validar ao sair de cada campo */

form.querySelectorAll("[required]").forEach(el => {
  el.addEventListener("blur", () => check(el));
});

/* Envio do formulário */

form.onsubmit = async e => {
  e.preventDefault();

  const bad = [...form.querySelectorAll("[required]")]
    .filter(el => !check(el));

  if (bad.length) {
    bad[0].focus();
    return;
  }

  const data = Object.fromEntries(new FormData(form));

  const ok = $("#ok");
  const m = $("#okmsg");
  const h = $("h3", ok);
  const btn = $("button[type=submit]", form);

  let sent = false;

  /* Envio para serviço de email, se configurado */

  if (CONFIG.formEndpoint) {
    /* Evitar enviar o mesmo pedido duas vezes */
    btn.disabled = true;
    btn.textContent = "A enviar…";

    try {
      const r = await fetch(CONFIG.formEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify(data)
      });

      sent = r.ok;
    } catch (_) {}

    btn.disabled = false;
    btn.textContent = "Enviar pedido";

    h.textContent = sent ? "Obrigada!" : "Ups, algo correu mal.";

    m.textContent = sent
      ? "O teu pedido foi enviado. A Lara responde-te em breve."
      : "Não foi possível enviar agora. Tenta novamente ou escreve diretamente por email.";
  } else {
    m.textContent =
      "O formulário está validado e pronto, mas ainda não está ligado a nenhum serviço de email: nada foi enviado. Define o endereço em CONFIG.formEndpoint para o ativar.";
  }

  /* Se o envio falhar, mostrar mensagem de erro */

  if (CONFIG.formEndpoint && !sent) {
    return ok.classList.add("show"), ok.focus();
  }

  /* Mostrar confirmação */

  form.style.display = "none";

  ok.classList.add("show");
  ok.focus();
};