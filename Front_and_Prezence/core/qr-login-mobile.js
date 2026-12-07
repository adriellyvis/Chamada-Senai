import { request } from './api.js';

const PREFIXO = 'PREZENCE:LOGIN_MOBILE_V1:';
let desafioAtual = null;
let timer = null;
let carregandoQr = null;

function garantirCss() {
  if (document.querySelector('link[data-prezence-qr-mobile-css]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('./qr-login-mobile.css', import.meta.url).href;
  link.dataset.prezenceQrMobileCss = '1';
  document.head.appendChild(link);
}

function carregarBibliotecaQr() {
  if (window.PrezenceQRCode) return Promise.resolve();
  if (carregandoQr) return carregandoQr;

  carregandoQr = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('./qrcode-local.js', import.meta.url).href;
    script.onload = () => window.PrezenceQRCode ? resolve() : reject(new Error('Biblioteca de QR indisponível.'));
    script.onerror = () => reject(new Error('Não foi possível carregar o gerador de QR.'));
    document.head.appendChild(script);
  });

  return carregandoQr;
}

export function montarCardEntrarNoCelular() {
  garantirCss();
  return `
    <article class="prezence-qr-mobile-card">
      <div class="prezence-qr-mobile-card__icon" aria-hidden="true"><span class="material-symbols-rounded">qr_code_2</span></div>
      <div class="prezence-qr-mobile-card__content">
        <span class="prezence-qr-mobile-card__eyebrow">Acesso rápido</span>
        <h3>Entrar no celular</h3>
        <p>Gere um QR temporário para abrir esta mesma conta no PreZenceMobile sem digitar a senha novamente.</p>
      </div>
      <button class="prezence-qr-mobile-card__button" id="btnEntrarCelularQr" type="button"><span class="material-symbols-rounded" aria-hidden="true">qr_code_scanner</span><span>Gerar QR para o celular</span></button>
    </article>
  `;
}

function criarModalSeNecessario() {
  garantirCss();
  let modal = document.getElementById('prezenceQrMobileModal');
  if (modal) return modal;

  modal = document.createElement('div');
  modal.id = 'prezenceQrMobileModal';
  modal.className = 'prezence-qr-mobile-modal';
  modal.hidden = true;
  modal.innerHTML = `
    <div class="prezence-qr-mobile-modal__backdrop" data-fechar-qr-mobile></div>
    <section class="prezence-qr-mobile-modal__panel" role="dialog" aria-modal="true" aria-labelledby="prezenceQrMobileTitulo">
      <button class="prezence-qr-mobile-modal__close" type="button" aria-label="Fechar" data-fechar-qr-mobile>×</button>
      <span class="prezence-qr-mobile-modal__eyebrow">PreZenceMobile</span>
      <h2 id="prezenceQrMobileTitulo">Entrar no celular</h2>
      <p>Abra o PreZenceMobile na tela de login e toque em <strong>Entrar com QR do computador</strong>.</p>
      <div class="prezence-qr-mobile-modal__qr"><canvas id="prezenceQrMobileCanvas" hidden></canvas></div>
      <div class="prezence-qr-mobile-modal__status" id="prezenceQrMobileStatus">Preparando QR...</div>
      <div class="prezence-qr-mobile-modal__timer">Expira em <strong id="prezenceQrMobileTempo">60s</strong></div>
      <div class="prezence-qr-mobile-modal__actions">
        <button type="button" id="prezenceQrMobileAtualizar">Gerar novo QR</button>
        <button type="button" data-fechar-qr-mobile>Cancelar</button>
      </div>
      <small>O código é de uso único e não contém sua senha nem o token atual do computador.</small>
    </section>
  `;
  document.body.appendChild(modal);

  modal.querySelectorAll('[data-fechar-qr-mobile]').forEach(el => {
    el.addEventListener('click', () => void fecharModal());
  });
  modal.querySelector('#prezenceQrMobileAtualizar')?.addEventListener('click', () => void gerar());
  return modal;
}

function desenharQr(texto) {
  const canvas = document.getElementById('prezenceQrMobileCanvas');
  if (!canvas || !window.PrezenceQRCode) throw new Error('Gerador de QR não carregado.');

  const qr = new window.PrezenceQRCode.QRCode(0, window.PrezenceQRCode.ErrorCorrectLevel.M);
  qr.addData(texto);
  qr.make();

  const count = qr.getModuleCount();
  const modulo = Math.max(4, Math.floor(260 / (count + 8)));
  const lado = (count + 8) * modulo;
  canvas.width = lado;
  canvas.height = lado;
  canvas.hidden = false;

  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, lado, lado);
  ctx.fillStyle = '#10112a';
  for (let y = 0; y < count; y++) {
    for (let x = 0; x < count; x++) {
      if (qr.isDark(y, x)) ctx.fillRect((x + 4) * modulo, (y + 4) * modulo, modulo, modulo);
    }
  }
}

function limparTimer() {
  if (timer) clearInterval(timer);
  timer = null;
}

async function cancelarAtual() {
  const atual = desafioAtual;
  desafioAtual = null;
  limparTimer();
  if (!atual?.id) return;
  try {
    await request('/auth/qr-mobile/cancelar', { method: 'POST', body: JSON.stringify({ id: atual.id }) });
  } catch (_) {
    // Pode já ter sido consumido/expirado; não bloqueia o fechamento.
  }
}

function iniciarContagem(expiraEm) {
  limparTimer();
  const status = document.getElementById('prezenceQrMobileStatus');
  const tempo = document.getElementById('prezenceQrMobileTempo');

  const atualizar = () => {
    const restante = Math.max(0, Math.ceil((expiraEm - Date.now()) / 1000));
    if (tempo) tempo.textContent = `${restante}s`;
    if (restante <= 0) {
      limparTimer();
      if (status) status.textContent = 'QR expirado. Gere um novo código.';
    }
  };

  atualizar();
  timer = setInterval(atualizar, 500);
}

async function gerar() {
  const modal = criarModalSeNecessario();
  const status = document.getElementById('prezenceQrMobileStatus');
  const canvas = document.getElementById('prezenceQrMobileCanvas');
  if (canvas) canvas.hidden = true;
  if (status) status.textContent = 'Gerando QR temporário...';

  await cancelarAtual();

  try {
    await carregarBibliotecaQr();
    const novo = await request('/auth/qr-mobile/criar', { method: 'POST', body: JSON.stringify({}) });
    if (!novo?.id || !novo?.segredoMobile || !novo?.expiraEm) throw new Error('Resposta inválida do servidor.');

    desafioAtual = novo;
    desenharQr(`${PREFIXO}${novo.id}:${novo.segredoMobile}`);
    if (status) status.textContent = 'No mobile: Entrar com QR do computador → aponte a câmera para este código.';
    iniciarContagem(Number(novo.expiraEm));
    modal.hidden = false;
  } catch (erro) {
    if (status) status.textContent = erro?.message || 'Não foi possível gerar o QR.';
  }
}

async function abrirModal() {
  const modal = criarModalSeNecessario();
  modal.hidden = false;
  await gerar();
}

async function fecharModal() {
  const modal = document.getElementById('prezenceQrMobileModal');
  if (modal) modal.hidden = true;
  await cancelarAtual();
}

export function configurarEntrarNoCelular() {
  garantirCss();
  const botao = document.getElementById('btnEntrarCelularQr');
  if (!botao || botao.dataset.qrMobileConfigurado === '1') return;
  botao.dataset.qrMobileConfigurado = '1';
  botao.addEventListener('click', () => void abrirModal());
}
