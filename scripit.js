/**
 * ============================================================
 *  JOGO ESTILO PAC-MAN  ·  script.js
 *  Basta incluir este arquivo na sua página:
 *      <script src="script.js"></script>
 *  O jogo se monta sozinho dentro do elemento #jogo-pac-man
 * ============================================================
 */
(function () {
  'use strict';

  /* --------------------------------------------------------
     MAPA DA LABIRINTO
     # = parede | . = pontinho | o = pílula | ' ' = vazio
     -------------------------------------------------------- */
  const MAPA_ORIGINAL = [
    '############################',
    '#............##............#',
    '#.####.#####.##.#####.####.#',
    '#o####.#####.##.#####.####o#',
    '#.####.#####.##.#####.####.#',
    '#..........................#',
    '#.####.##.########.##.####.#',
    '#.####.##.########.##.####.#',
    '#......##....##....##......#',
    '######.##### ## #####.######',
    '     #.##### ## #####.#     ',
    '     #.##          ##.#     ',
    '     #.## ###--### ##.#     ',
    '######.## #      # ##.######',
    '      .   #      #   .      ',
    '######.## #      # ##.######',
    '     #.## ######## ##.#     ',
    '     #.##          ##.#     ',
    '     #.## ######## ##.#     ',
    '######.## ######## ##.######',
    '#............##............#',
    '#.####.#####.##.#####.####.#',
    '#.####.#####.##.#####.####.#',
    '#o..##.......  .......##..o#',
    '###.##.##.########.##.##.###',
    '###.##.##.########.##.##.###',
    '#......##....##....##......#',
    '#.##########.##.##########.#',
    '#.##########.##.##########.#',
    '#..........................#',
    '############################'
  ];

  const COLS = MAPA_ORIGINAL[0].length;
  const ROWS = MAPA_ORIGINAL.length;
  const TILE = 20;                     // tamanho de cada célula em px
  const W = COLS * TILE;
  const H = ROWS * TILE;

  // direções (x, y)
  const DIR = {
    esq:  { x: -1, y:  0 },
    dir:  { x:  1, y:  0 },
    cima: { x:  0, y: -1 },
    baixo:{ x:  0, y:  1 },
    parado:{x:  0, y:  0 }
  };

  const CORES_FANTASMAS = {
    blinky: '#ff0000',
    pinky:  '#ffb8ff',
    inky:   '#00ffff',
    clyde:  '#ffb852'
  };

  /* --------------------------------------------------------
     ESTADO DO JOGO
     -------------------------------------------------------- */
  let canvas, ctx, mapa, pontos, totalPontos;
  let estado = 'menu';            // menu | jogando | pausa | fim | venceu
  let placar = 0;
  let recordes = Number(localStorage.getItem('pacman_recorde') || 0);
  let vidas = 3;
  let nivel = 1;
  let frame = 0;
  let loopId = null;
  let teclaPendente = null;

  // Pac-Man
  const pac = {
    x: 0, y: 0,              // posição em pixels (canto superior-esquerdo)
    dir: DIR.esq,
    proximaDir: DIR.esq,
    boca: 0,                 // animação da boca
    comendo: false
  };

  // Fantasmas
  let fantasmas = [];

  /* --------------------------------------------------------
     UTILIDADES
     -------------------------------------------------------- */
  function tileDe(px) { return Math.floor(px / TILE); }
  function pxDe(tile) { return tile * TILE; }

  function celula(tx, ty) {
    if (ty < 0 || ty >= ROWS || tx < 0 || tx >= COLS) return '#';
    return mapa[ty][tx];
  }

  function ehParede(tx, ty) {
    const c = celula(tx, ty);
    return c === '#' || c === '-';
  }

  function noCentro(obj) {
    return (obj.x % TILE === 0) && (obj.y % TILE === 0);
  }

  function podeIr(dir) {
    if (dir === DIR.parado) return true;
    const tx = tileDe(pac.x) + dir.x;
    const ty = tileDe(pac.y) + dir.y;
    return !ehParede(tx, ty);
  }

  /* --------------------------------------------------------
     INICIALIZAÇÃO
     -------------------------------------------------------- */
  function criarMapa() {
    mapa = MAPA_ORIGINAL.map(l => l.split(''));
    totalPontos = 0;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (mapa[y][x] === '.' || mapa[y][x] === 'o') totalPontos++;
      }
    }
  }

  function resetarPosicoes() {
    // Pac-Man começa entre os túneis
    pac.x = pxDe(13);
    pac.y = pxDe(23);
    pac.dir = DIR.esq;
    pac.proximaDir = DIR.esq;

    const inicio = [
      { id: 'blinky', tx: 13, ty: 11, modo: 'perseguir' },
      { id: 'pinky',  tx: 13, ty: 14, modo: 'perseguir' },
      { id: 'inky',   tx: 11, ty: 14, modo: 'espalhar'  },
      { id: 'clyde',  tx: 15, ty: 14, modo: 'espalhar'  }
    ];

    fantasmas = inicio.map(g => ({
      id: g.id,
      x: pxDe(g.tx),
      y: pxDe(g.ty),
      dir: DIR.esq,
      modo: g.modo,
      cor: CORES_FANTASMAS[g.id],
      assustado: false,
      retorno: false
    }));
  }

  function novoJogo() {
    criarMapa();
    placar = 0;
    vidas = 3;
    nivel = 1;
    pontos = 0;
    resetarPosicoes();
    estado = 'jogando';
  }

  /* --------------------------------------------------------
     MOVIMENTO
     -------------------------------------------------------- */
  function moverPac() {
    // tenta virar para a direção escolhida pelo jogador
    if (teclaPendente && podeIr(teclaPendente)) {
      pac.proximaDir = teclaPendente;
      teclaPendente = null;
    }

    // vira se possível
    if (noCentro(pac) && podeIr(pac.proximaDir)) {
      pac.dir = pac.proximaDir;
    }

    const nx = pac.x + pac.dir.x * 2;
    const ny = pac.y + pac.dir.y * 2;

    // túnel: sai de um lado e entra pelo outro
    if (nx < -TILE) pac.x = W;
    else if (nx > W) pac.x = -TILE;
    else if (noCentro(pac) && !podeIr(pac.dir)) {
      // gruda na parede
    } else {
      pac.x = nx;
      pac.y = ny;
    }

    // alinha suavemente ao virar
    if (noCentro(pac) === false && pac.dir !== DIR.parado) {
      if (pac.dir.x !== 0) pac.y = Math.round(pac.y / TILE) * TILE;
      if (pac.dir.y !== 0) pac.x = Math.round(pac.x / TILE) * TILE;
    }

    // come pontos
    const tx = tileDe(pac.x);
    const ty = tileDe(pac.y);
    const c = celula(tx, ty);

    if (c === '.') {
      mapa[ty][tx] = ' ';
      placar += 10;
      pontos++;
      pac.comendo = true;
    } else if (c === 'o') {
      mapa[ty][tx] = ' ';
      placar += 50;
      pontos++;
      pac.comendo = true;
      fantasmas.forEach(g => {
        if (!g.retorno) {
          g.assustado = true;
          g.modo = 'fugir';
        }
      });
      setTimeout(() => {
        fantasmas.forEach(g => {
          g.assustado = false;
          if (g.modo === 'fugir') g.modo = 'perseguir';
        });
      }, 6000);
    } else {
      pac.comendo = false;
    }

    if (pontos >= totalPontos) {
      estado = 'venceu';
    }
  }

  function melhorDirParaFantasma(g) {
    const gTx = tileDe(g.x);
    const gTy = tileDe(g.y);
    const pTx = tileDe(pac.x);
    const pTy = tileDe(pac.y);

    let alvoX = pTx, alvoY = pTy;

    if (g.modo === 'espalhar') {
      // canto distante
      const cantos = [[COLS - 2, 1], [1, 1], [COLS - 2, ROWS - 2], [1, ROWS - 2]];
      const c = cantos[['blinky','pinky','inky','clyde'].indexOf(g.id) % 4];
      alvoX = c[0]; alvoY = c[1];
    } else if (g.modo === 'fugir') {
      alvoX = COLS - pTx;
      alvoY = ROWS - pTy;
    }

    const opcoes = [DIR.cima, DIR.baixo, DIR.esq, DIR.dir]
      .filter(d => !ehParede(gTx + d.x, gTy + d.y))
      .filter(d => !(d.x === -g.dir.x && d.y === -g.dir.y)); // não volta

    if (opcoes.length === 0) {
      // obrigado a voltar
      return { x: -g.dir.x, y: -g.dir.y };
    }

    // escolhe o vizinho mais próximo do alvo
    let melhor = opcoes[0];
    let melhorDist = Infinity;
    for (const d of opcoes) {
      const nx = gTx + d.x;
      const ny = gTy + d.y;
      const dist = Math.abs(nx - alvoX) + Math.abs(ny - alvoY);
      if (dist < melhorDist) {
        melhorDist = dist;
        melhor = d;
      }
    }
    return melhor;
  }

  function moverFantasmas() {
    fantasmas.forEach(g => {
      if (noCentro(g)) {
        const novaDir = melhorDirParaFantasma(g);
        g.dir = { x: novaDir.x, y: novaDir.y };
        // alinha no centro da célula
        g.x = pxDe(tileDe(g.x));
        g.y = pxDe(tileDe(g.y));
      }

      const vel = g.assustado ? 1.5 : 2.2;
      const nx = g.x + g.dir.x * vel;
      const ny = g.y + g.dir.y * vel;

      // túnel
      if (nx < -TILE) g.x = W;
      else if (nx > W) g.x = -TILE;
      else {
        g.x = nx;
        g.y = ny;
      }

      // gruda em paredes se sair do alinhamento
      if (g.dir.x !== 0 && !noCentro(g)) {
        const ty = tileDe(g.y);
        if (ehParede(tileDe(g.x) + (g.dir.x > 0 ? 1 : -1), ty) &&
            Math.abs(g.y - pxDe(ty)) < 3) {
          g.x = pxDe(tileDe(g.x));
        }
      }
      if (g.dir.y !== 0 && !noCentro(g)) {
        const tx = tileDe(g.x);
        if (ehParede(tx, tileDe(g.y) + (g.dir.y > 0 ? 1 : -1)) &&
            Math.abs(g.x - pxDe(tx)) < 3) {
          g.y = pxDe(tileDe(g.y));
        }
      }
    });
  }

  function verificarColisao() {
    for (const g of fantasmas) {
      const dx = Math.abs(g.x - pac.x);
      const dy = Math.abs(g.y - pac.y);
      if (dx < TILE * 0.7 && dy < TILE * 0.7) {
        if (g.assustado && !g.retorno) {
          // comeu o fantasma
          placar += 200;
          g.retorno = true;
          g.assustado = false;
          g.modo = 'fugir';
          setTimeout(() => {
            g.retorno = false;
            g.x = pxDe(13);
            g.y = pxDe(14);
            g.modo = 'perseguir';
          }, 2500);
        } else if (!g.retorno) {
          perderVida();
        }
        break;
      }
    }
  }

  function perderVida() {
    vidas--;
    if (vidas <= 0) {
      estado = 'fim';
      salvarRecorde();
    } else {
      resetarPosicoes();
    }
  }

  function salvarRecorde() {
    if (placar > recordes) {
      recordes = placar;
      localStorage.setItem('pacman_recorde', String(recordes));
    }
  }

  /* --------------------------------------------------------
     DESENHO
     -------------------------------------------------------- */
  function desenharMapa() {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const c = mapa[y][x];
        const px = x * TILE;
        const py = y * TILE;

        if (c === '#') {
          // bloco de parede estilo arcade
          ctx.fillStyle = '#2121de';
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = '#3b3bff';
          ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
          ctx.fillStyle = '#2121de';
          ctx.fillRect(px + 5, py + 5, TILE - 10, TILE - 10);
        } else if (c === '-') {
          // portão da casa dos fantasmas
          ctx.fillStyle = '#ffb8de';
          ctx.fillRect(px, py + TILE / 2 - 2, TILE, 4);
        } else if (c === '.') {
          ctx.fillStyle = '#ffd8a8';
          ctx.beginPath();
          ctx.arc(px + TILE / 2, py + TILE / 2, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (c === 'o') {
          const r = 5 + Math.sin(frame / 8) * 2;
          ctx.fillStyle = '#ffd8a8';
          ctx.beginPath();
          ctx.arc(px + TILE / 2, py + TILE / 2, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function desenharPac() {
    const cx = pac.x + TILE / 2;
    const cy = pac.y + TILE / 2;

    // ângulo da boca conforme a direção
    let angulo = 0;
    if (pac.dir === DIR.esq)  angulo = Math.PI;
    if (pac.dir === DIR.cima) angulo = -Math.PI / 2;
    if (pac.dir === DIR.baixo)angulo = Math.PI / 2;

    pac.boca = pac.comendo
      ? Math.abs(Math.sin(frame / 4)) * 0.35 + 0.05
      : 0.25;

    const abre = pac.boca;

    ctx.fillStyle = '#ffe600';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, TILE / 2 - 1, angulo + abre, angulo + Math.PI * 2 - abre);
    ctx.closePath();
    ctx.fill();
  }

  function desenharFantasma(g) {
    const cx = g.x + TILE / 2;
    const cy = g.y + TILE / 2;
    const r = TILE / 2 - 1;

    let cor = g.cor;
    if (g.assustado) {
      cor = (Math.floor(frame / 6) % 2 === 0) ? '#2121de' : '#ffffff';
    }

    ctx.fillStyle = cor;
    // corpo (meia-círculo + retângulo)
    ctx.beginPath();
    ctx.arc(cx, cy - 1, r, Math.PI, 0);
    ctx.lineTo(cx + r, cy + r - 2);
    // ondas da saia
    const ondas = 3;
    const largura = (r * 2) / ondas;
    for (let i = 0; i < ondas; i++) {
      const x0 = cx + r - i * largura;
      const x1 = x0 - largura;
      ctx.quadraticCurveTo(x0 - largura / 2, cy + r - 6, x1, cy + r - 2);
    }
    ctx.closePath();
    ctx.fill();

    // olos
    if (!g.assustado) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 4, cy - 2, 3, 0, Math.PI * 2);
      ctx.arc(cx + 4, cy - 2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2121de';
      const olhoX = g.dir.x * 1.5;
      const olhoY = g.dir.y * 1.5;
      ctx.beginPath();
      ctx.arc(cx - 4 + olhoX, cy - 2 + olhoY, 1.5, 0, Math.PI * 2);
      ctx.arc(cx + 4 + olhoX, cy - 2 + olhoY, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // cara assustada
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 4, cy - 3, 2, 0, Math.PI * 2);
      ctx.arc(cx + 4, cy - 3, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy + 4);
      ctx.lineTo(cx - 3, cy + 2);
      ctx.lineTo(cx - 1, cy + 4);
      ctx.lineTo(cx + 1, cy + 2);
      ctx.lineTo(cx + 3, cy + 4);
      ctx.lineTo(cx + 5, cy + 2);
      ctx.stroke();
    }
  }

  function desenharHUD() {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('PLACAR', 8, H + 16);
    ctx.fillStyle = '#ffe600';
    ctx.fillText(String(placar).padStart(6, '0'), 8, H + 32);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText('RECORDE', W / 2, H + 16);
    ctx.fillStyle = '#ffe600';
    ctx.fillText(String(recordes).padStart(6, '0'), W / 2, H + 32);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText('NÍVEL ' + nivel, W - 8, H + 16);
    // vidas
    for (let i = 0; i < vidas; i++) {
      const lx = W - 14 - i * 16;
      const ly = H + 26;
      ctx.fillStyle = '#ffe600';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.arc(lx, ly, 6, 0.3, Math.PI * 2 - 0.3);
      ctx.closePath();
      ctx.fill();
    }
  }

  function desenharSobreposicao(titulo, subtitulo, cor) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.fillStyle = cor;
    ctx.font = 'bold 28px "Courier New", monospace';
    ctx.fillText(titulo, W / 2, H / 2 - 10);

    ctx.fillStyle = '#ffffff';
    ctx.font = '14px "Courier New", monospace';
    ctx.fillText(subtitulo, W / 2, H / 2 + 18);
  }

  function desenhar() {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H + 40);

    desenharMapa();
    fantasmas.forEach(desenharFantasma);
    desenharPac();
    desenharHUD();

    if (estado === 'menu') {
      desenharSobreposicao('PAC-MAN', 'Pressione ENTER ou clique para começar', '#ffe600');
    } else if (estado === 'pausa') {
      desenharSobreposicao('PAUSADO', 'Pressione P para continuar', '#00ffff');
    } else if (estado === 'fim') {
      desenharSobreposicao('FIM DE JOGO', 'Placar: ' + placar + '  ·  ENTER para reiniciar', '#ff4444');
    } else if (estado === 'venceu') {
      desenharSobreposicao('VOCÊ VENCEU!', 'Placar: ' + placar + '  ·  ENTER para jogar de novo', '#44ff44');
    }
  }

  /* --------------------------------------------------------
     LOOP PRINCIPAL
     -------------------------------------------------------- */
  function atualizar() {
    frame++;
    if (estado === 'jogando') {
      moverPac();
      moverFantasmas();
      if (estado === 'jogando') verificarColisao();
    }
    desenhar();
  }

  function iniciarLoop() {
    if (loopId) cancelAnimationFrame(loopId);
    function passo() {
      atualizar();
      loopId = requestAnimationFrame(passo);
    }
    loopId = requestAnimationFrame(passo);
  }

  /* --------------------------------------------------------
     ENTRADA (teclado + toque/clique)
     -------------------------------------------------------- */
  function onKeyDown(e) {
    const k = e.key;

    const mapaTeclas = {
      ArrowUp: DIR.cima, ArrowDown: DIR.baixo,
      ArrowLeft: DIR.esq, ArrowRight: DIR.dir,
      w: DIR.cima, s: DIR.baixo, a: DIR.esq, d: DIR.dir,
      W: DIR.cima, S: DIR.baixo, A: DIR.esq, D: DIR.dir
    };

    if (mapaTeclas[k]) {
      e.preventDefault();
      teclaPendente = mapaTeclas[k];
      if (estado === 'menu') novoJogo();
      return;
    }

    if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      if (estado === 'menu' || estado === 'fim' || estado === 'venceu') {
        novoJogo();
      }
    }

    if (k === 'p' || k === 'P') {
      if (estado === 'jogando') estado = 'pausa';
      else if (estado === 'pausa') estado = 'jogando';
    }
  }

  function onTouchStart(e) {
    if (estado !== 'jogando' && estado !== 'menu') return;
    if (estado === 'menu') { novoJogo(); return; }

    const rect = canvas.getBoundingClientRect();
    const x = (e.touches[0].clientX - rect.left) / rect.width * W;
    const y = (e.touches[0].clientY - rect.top) / rect.height * H;

    const cx = pac.x + TILE / 2;
    const cy = pac.y + TILE / 2;
    const dx = x - cx;
    const dy = y - cy;

    if (Math.abs(dx) > Math.abs(dy)) {
      teclaPendente = dx > 0 ? DIR.dir : DIR.esq;
    } else {
      teclaPendente = dy > 0 ? DIR.baixo : DIR.cima;
    }
    e.preventDefault();
  }

  function onClickCanvas() {
    if (estado === 'menu' || estado === 'fim' || estado === 'venceu') {
      novoJogo();
    }
  }

  /* --------------------------------------------------------
     MONTAGEM DA PÁGINA (insere o jogo no meio da página)
     -------------------------------------------------------- */
  function montar() {
    const alvo = document.getElementById('jogo-pac-man') || document.body;

    alvo.classList.add('jogo-pac-man');

    // HUD superior
    const hud = document.createElement('div');
    hud.className = 'pm-hud';
    hud.innerHTML =
      '<span class="pm-marca">● PAC-MAN</span>' +
      '<span class="pm-dica">Setas / WASD mover · P pausar</span>';

    // canvas
    canvas = document.createElement('canvas');
    canvas.className = 'pm-canvas';
    canvas.width = W;
    canvas.height = H + 40;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-label', 'Jogo estilo Pac-Man');

    // botões de toque (celular)
    const controles = document.createElement('div');
    controles.className = 'pm-controles';
    ['cima', 'esq', 'baixo', 'dir'].forEach(lado => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pm-botao pm-' + lado;
      b.textContent = { cima: '▲', esq: '◀', baixo: '▼', dir: '▶' }[lado];
      b.setAttribute('aria-label', 'Mover para ' + lado);
      const mapaLado = { cima: DIR.cima, esq: DIR.esq, baixo: DIR.baixo, dir: DIR.dir };
      b.addEventListener('touchstart', (ev) => {
        ev.preventDefault();
        if (estado === 'menu') novoJogo();
        teclaPendente = mapaLado[lado];
      }, { passive: false });
      b.addEventListener('click', (ev) => {
        ev.preventDefault();
        if (estado === 'menu') novoJogo();
        teclaPendente = mapaLado[lado];
      });
      controles.appendChild(b);
    });

    // legenda
    const legenda = document.createElement('p');
    legenda.className = 'pm-legenda';
    legenda.textContent =
      'Coma todos os pontos, pegue as pílulas grandes para perseguir os fantasmas e desvie deles sem pílula!';

    alvo.appendChild(hud);
    alvo.appendChild(canvas);
    alvo.appendChild(controles);
    alvo.appendChild(legenda);

    ctx = canvas.getContext('2d');

    // eventos
    document.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('click', onClickCanvas);

    // foco para capturar teclado
    canvas.tabIndex = 0;

    criarMapa();
    resetarPosicoes();
    iniciarLoop();
  }

  // espera o DOM estar pronto
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', montar);
  } else {
    montar();
  }
})();
