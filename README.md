# Lara · Fotografia — site portfólio

Site estático de uma página (one-page) para a fotógrafa Lara: música, retratos, eventos e casamentos.
Publicado em **larauerc.com** (ficheiro `CNAME` → GitHub Pages). Sem build, sem frameworks, sem dependências: HTML + CSS + JS puro.

Idioma do site e dos comentários no código: **português de Portugal** (pt-PT). Mantém esse registo em textos novos (ex.: "telemóvel", "contacto", tratamento por "tu").

---

## Estrutura

```
index.html        Toda a página (navegação, secções, formulário, lightbox)
style.css         Estilos. No topo há um "painel" de variáveis CSS com TODAS as cores
script.js         Comportamento: menu, animações, galeria, lightbox, formulário
CNAME             Domínio do GitHub Pages (larauerc.com)
.gitignore        Ignora .DS_Store e _originais/
Assets/
  larauerc1-01.png       Logo da navegação (branco)
  larauerc.png           Favicon
  Profile.jpg            Retrato no topo (hero)
  Profile_01.jpeg        Imagem og:image (partilha em redes sociais)
  Music/Music_NN.jpg         ┐
  Eventos/Evento_NN.jpg      │ Fotos do portfólio, numeradas com 2 dígitos
  Retratos/Retrato_NN.jpg    │ (01, 02, ...), sempre .jpg
  Casamentos/Casamento_NN.jpg┘
  Videos/Video_01..04         Vídeos da secção "Vídeos"
_originais/       Cópia das fotos em resolução original (NÃO publicar; está no .gitignore)
```

## Secções da página (por ordem)

| id | Conteúdo | Notas |
|---|---|---|
| `header` | Logo, links, botão "Contacto" | Sticky. No telemóvel (≤820px) vira menu hambúrguer |
| `#inicio` | Retrato (cantos retos) + apresentação ("Olá! Sou a Lara.", é o único `<h1>`) | |
| `#portfolio` | Cartões das categorias + galeria (masonry) | Gerado por JS a partir de `CONFIG.cats` |
| `#videos` | 4 `<video>` | Caminhos relativos `Assets/Videos/...` |
| `#sobre` | "Sobre mim": texto + lista de factos | Textos entre `[ ]` são provisórios, a preencher pela Lara. Cores em `--sobre-*` |
| `#contacto` | Formulário em 4 blocos (fieldsets) | Envia para Formspree |
| `footer` | Chamada final, links, botão | O botão tem a classe `yellow` por razões históricas (já não é amarelo) |
| `#lb` | Lightbox (visualizador de fotos) | Setas, Escape, swipe no telemóvel |

---

## Como fazer as tarefas mais comuns

### Adicionar fotos a uma categoria
1. Coloca o ficheiro na pasta certa com o próximo número: ex. `Assets/Music/Music_41.jpg`.
2. Em `script.js`, dentro de `CONFIG.cats`, aumenta o número em `nums(N)` dessa categoria:
   ```js
   files: seq("Music", "Music", nums(41))
   ```
   Contagens atuais: Música 40 · Eventos 10 · Retratos 15 · Casamentos 18.
3. **Reduz a foto antes** (ver "Imagens" abaixo). Nunca publiques originais de câmara.

Se uma foto não existir, o JS esconde-a (`dropPhoto`), mas o navegador regista um 404 — por isso o `N` deve corresponder ao número real de ficheiros.

### Adicionar uma categoria nova
Acrescenta um objeto a `CONFIG.cats` em `script.js` (`id`, `title`, `desc`, `cover`, `files`). Cartão e separador são criados automaticamente.

### Mudar cores
**Só no painel `:root` no topo de `style.css`.** Regra do projeto: abaixo do painel não há cores escritas à mão — tudo usa `var(--...)`. Se criares um estilo novo com cor, cria primeiro a variável no painel (na secção certa) e usa-a.

Cores base: `--primary: #002FA7` (azul da marca), `--ink: #14141A`, `--accent: #ffffff`.

### Formulário
- Endpoint em `CONFIG.formEndpoint` (`script.js`): Formspree `https://formspree.io/f/moedgjad`. **Não submeter o formulário em testes** — envia emails reais. Para testar, substituir temporariamente `window.fetch` na consola.
- Campos obrigatórios: nome, email, tipo, descrição, RGPD. Mensagens de erro em `msgs`.
- Durante o envio o botão fica desativado ("A enviar…"). Em erro, a caixa `#ok` mostra "Ups, algo correu mal."; em sucesso "Obrigada!" e o formulário é escondido.

### Depois de alterar CSS ou JS
Incrementa a versão em `index.html` (`style.css?v=3`, `script.js?v=3`) para os visitantes não ficarem com a versão em cache.

---

## Imagens

As fotos foram reduzidas (596 MB → 26 MB). Para fotos novas, usar os mesmos parâmetros (ImageMagick está instalado na máquina do utilizador, Windows):

```bash
magick ORIGINAL.jpg -auto-orient -profile "C:/Windows/System32/spool/drivers/color/sRGB Color Space Profile.icm" \
  -resize "2000x2000>" -strip -sampling-factor 4:2:0 -interlace Plane -quality 82 Assets/Pasta/Nome_NN.jpg
```

- `-auto-orient` **antes** de `-strip`, senão fotos ao alto ficam deitadas (perde-se a etiqueta EXIF).
- `-profile sRGB` é obrigatório: muitas fotos originais vêm em Adobe RGB ou Display P3 e ficariam com cores lavadas sem conversão.
- Guarda o original em `_originais/` com o mesmo caminho relativo.

Os vídeos ainda são pesados (29–45 MB cada) e não foram comprimidos. `Assets/Videos/asd.mp4` não é usado pelo site.

---

## Armadilhas conhecidas (já corrigidas — não reintroduzir)

- **Botão azul em fundo azul.** `#inicio`, o menu do telemóvel e o footer têm fundo `--primary`. Um `.btn.primary` normal desaparece lá. Há regras específicas: `#inicio .btn.primary` (variáveis `--inicio-btn-*`) e `.links .btn.primary` no media query (variáveis `--nav-mobile-btn-*`).
- **Regras de links a apanhar botões.** `.links a` e `.fcols a` tinham mais especificidade que `.btn` e estragavam padding/display dos botões. Agora usam `a:not(.btn)`. Mantém esse padrão em regras novas para links de navegação/rodapé.
- **Menu do telemóvel fechado** usa `visibility: hidden` (com atraso na transição) para o Tab não passar por links fora do ecrã. Fecha com Escape (`setMenu(false)` em `script.js`).
- **Navegação ativa:** o `IntersectionObserver` observa `inicio`, `portfolio`, `videos`, `sobre`, `contacto`. Ao acrescentar uma secção, acrescenta o `id` a essa lista e põe o link no menu e no rodapé pela mesma ordem da página.
- **`header` tem `backdrop-filter`**, o que faz dele o "containing block" de filhos `position: fixed` (o menu móvel). Funciona porque o offset coincide com a altura do header (72px); ter em conta se mexeres na altura.

## Pontos em aberto / ideias

- `--accent` é branco, por isso `--footer-highlight` ("Vamos fotografá-la.") e `--footer-links-hover` não se distinguem do texto normal. Escolher uma cor de destaque é decisão da cliente.
- Lightbox não prende o foco (Tab pode sair do diálogo).
- Cartões `.cat` são `<button>` com `<h3>`/`<p>` dentro (HTML tecnicamente inválido, funciona).
- No rodapé faltam os links de Instagram e email (há um comentário `ADICIONAR` no `index.html`).

## Testar localmente

Não há Python nem Node na máquina do utilizador. Abrir `index.html` diretamente funciona na maior parte, mas para testar como em produção usar um servidor estático (ex.: `HttpListener` em PowerShell, ou a extensão Live Server do VS Code). Verificar sempre em largura de telemóvel (375px) e desktop.
