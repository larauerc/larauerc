
/* Lara · Fotografia · comportamento do site */

/* ===== CONFIG: edita aqui textos, categorias e fotos ===== */
/* ASSETS = pasta das imagens. Se os ficheiros ficarem no mesmo servidor do site, usa "Assets/". */

/*const ASSETS = "https://larauerc.com/Assets/";*/


const ASSETS = "Assets/";


const seq = (dir, pre, ns) =>
  ns.map(n => `${dir}/${pre}_${String(n).padStart(2, "0")}.jpg`);

const CONFIG = {
  formEndpoint: "https://formspree.io/f/moedgjad",

cats: [

  // MÚSICA
  {
    id: "musica",
    title: "Música",
    desc: "",
    cover: "Music/Music_24.jpg",
    files: seq("Music", "Music", Array.from({ length: 40 }, (_, i) => i + 1))
  },

  // EVENTOS
  {
    id: "eventos",
    title: "Eventos",
    desc: "",
    cover: "Eventos/Evento_03.jpg",
	files: seq("Eventos", "Evento", Array.from({ length: 3 }, (_, i) => i + 1))
   
  },

	// RETRATOS
	{
	  id: "retratos",
	  title: "Retratos",
	  desc: "",
	  cover: "Retratos/Retrato_01.jpg",
	  files: seq("Retratos", "Retrato", Array.from({ length: 17 }, (_, i) => i + 1))
	},

  // CASAMENTOS
  {
    id: "casamentos",
    title: "Casamentos",
    desc: "",
    cover: "Assets/Casamentos/Casamento_02.jpg",
    files: seq("Casamentos", "Casamento", Array.from({ length: 20 }, (_, i) => i + 1))
  }

]
}

/* ===== PREPARAR CATEGORIAS E FOTOGRAFIAS ===== */

CONFIG.cats.forEach(c => {
  c.photos = c.files.map((f, i) => ({
    src: ASSETS + f,
    alt: `${c.title}: fotografia ${i + 1}`
  }));

c.cover = ASSETS + c.cover;
});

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

bg.onclick = () => {
  const o = mn.classList.toggle("open");

  bg.setAttribute("aria-expanded", o);
  bg.setAttribute("aria-label", o ? "Fechar menu" : "Abrir menu");
};

mn.addEventListener("click", e => {
  if (e.target.closest("a")) {
    mn.classList.remove("open");
    bg.setAttribute("aria-expanded", "false");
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

["inicio", "sobre", "portfolio", "videos"].forEach(id => {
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

/* Abrir categoria */

function openCat(id, scroll) {
  cur = CONFIG.cats.find(c => c.id === id);

  gal.hidden = false;

  tabs.querySelectorAll(".tab").forEach(t => {
    t.setAttribute("aria-selected", t.dataset.id === id);
  });

  $("#gdesc").textContent = cur.desc;

  items = cur.photos;
  mas.innerHTML = "";

  /* Criar imagens da galeria */

  items.forEach((p, i) => {
    const b = document.createElement("button");

    b.style.animationDelay = i * 70 + "ms";
    b.setAttribute("aria-label", "Abrir foto " + (i + 1));

    b.innerHTML = `
      <img
        src="${p.src}"
        alt="${p.alt}"
        loading="lazy"
        decoding="async"
      >
    `;

    b.onclick = () => show(i);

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

/* Mostrar fotografia */

function show(i) {
  idx = (i + items.length) % items.length;

  const p = items[idx];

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

/* Fechar lightbox */

function close() {
  lb.classList.remove("open");
  document.body.style.overflow = "";

  last && last.focus();
}

/* Controlos do lightbox */

$(".x", lb).onclick = close;

$(".p", lb).onclick = () => show(idx - 1);

$(".n", lb).onclick = () => show(idx + 1);

/* Fechar ao clicar fora da fotografia */

lb.addEventListener("click", e => {
  if (e.target === lb) close();
});

/* Navegação por teclado */

addEventListener("keydown", e => {
  if (!lb.classList.contains("open")) return;

  if (e.key === "Escape") close();

  if (e.key === "ArrowLeft") show(idx - 1);

  if (e.key === "ArrowRight") show(idx + 1);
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
    show(idx + (d < 0 ? 1 : -1));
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

  let sent = false;

  /* Envio para serviço de email, se configurado */

  if (CONFIG.formEndpoint) {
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
