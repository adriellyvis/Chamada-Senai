(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const trigger = $('mobileAccessTrigger');
  const modal = $('mobileAccessModal');
  const status = $('mobileUrlStatus');
  const canvas = $('mobileQrCanvas');
  const badge = $('mobileSecureBadge');
  const placeholder = $('mobileQrPlaceholder');
  const currentUrl = $('mobileCurrentUrl');
  const detectAgain = $('mobileDetectAgain');
  const copyButton = $('mobileCopyLink');

  if (!trigger || !modal || !canvas || !window.PrezenceQRCode) return;

  let endereco = '';
  let ultimoFoco = null;

  const localhost = (host) => /^(?:localhost|127(?:\.|$)|\[?::1\]?|0\.0\.0\.0)$/i.test(host) || /^127\./.test(host);

  function desenharQr(texto) {
    const q = new window.PrezenceQRCode.QRCode(0, window.PrezenceQRCode.ErrorCorrectLevel.M);
    q.addData(texto);
    q.make();

    const margem = 4;
    const n = q.getModuleCount();
    const celula = Math.max(2, Math.floor(235 / (n + 8)));
    const tamanho = (n + margem * 2) * celula;
    const escala = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = tamanho * escala;
    canvas.height = tamanho * escala;
    canvas.style.width = `${tamanho}px`;
    canvas.style.height = `${tamanho}px`;

    const ctx = canvas.getContext('2d');
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, tamanho, tamanho);
    ctx.fillStyle = '#12152b';

    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        if (q.isDark(y, x)) {
          ctx.fillRect((x + margem) * celula, (y + margem) * celula, celula, celula);
        }
      }
    }
  }

  function mostrar(url) {
    endereco = url || '';
    const valido = Boolean(url);

    canvas.hidden = !valido;
    if (placeholder) placeholder.hidden = valido;
    if (currentUrl) currentUrl.textContent = url || 'Não foi possível detectar o endereço da rede.';

    if (status) status.className = 'mobile-url-status';
    if (badge) badge.classList.remove('is-secure', 'is-warning');

    if (!valido) {
      if (status) {
        status.textContent = 'Inicie o PreZence pelo servidor de rede e tente detectar novamente.';
        status.classList.add('is-warning');
      }
      if (badge) badge.classList.add('is-warning');
      return;
    }

    try {
      desenharQr(url);
    } catch (_) {
      canvas.hidden = true;
      if (placeholder) placeholder.hidden = false;
      if (status) status.textContent = 'Falha ao gerar o QR Code.';
      return;
    }

    const parsed = new URL(url);
    const inseguro = parsed.protocol !== 'https:';
    const local = localhost(parsed.hostname);

    if (status) {
      status.textContent = local
        ? 'Este endereço funciona apenas neste computador.'
        : inseguro
          ? 'Link da rede pronto. Câmera/biometria no navegador podem exigir HTTPS.'
          : 'Endereço pronto para acesso pelo celular.';
      status.classList.add((inseguro || local) ? 'is-warning' : 'is-success');
    }

    if (badge) badge.classList.add((inseguro || local) ? 'is-warning' : 'is-secure');
  }

  async function detectar() {
    let link = null;
    let origem = '';
    const configuracao = window.PrezenceNetwork;

    if (configuracao && configuracao.automatico && configuracao.fonte === 'servidor_python') {
      try {
        const resposta = await fetch('/__prezence/network.json', { cache: 'no-store' });
        if (resposta.ok) {
          const dados = await resposta.json();
          const url = new URL(dados.url);
          if (['http:', 'https:'].includes(url.protocol) && !localhost(url.hostname) && !url.username && !url.password) {
            url.search = '';
            url.hash = '';
            link = url.toString();
            origem = 'servidor';
          }
        }
      } catch (_) {
        // Usa a configuração inicial como fallback.
      }
    }

    if (!link && configuracao && configuracao.automatico && configuracao.url) {
      try {
        const url = new URL(configuracao.url);
        if (['http:', 'https:'].includes(url.protocol) && !localhost(url.hostname) && !url.username && !url.password) {
          url.search = '';
          url.hash = '';
          link = url.toString();
          origem = configuracao.fonte === 'servidor_python' ? 'servidor' : 'configuracao';
        }
      } catch (_) {
        // Configuração inválida; tenta a URL atual.
      }
    }

    if (!link && !localhost(window.location.hostname) && ['http:', 'https:'].includes(window.location.protocol)) {
      const url = new URL(window.location.href);
      url.search = '';
      url.hash = '';
      link = url.toString();
      origem = 'aba';
    }

    if (modal.hidden) return;
    mostrar(link);

    if (origem === 'aba' && status) {
      status.textContent = 'Endereço atual usado para o QR Code. Para detecção automática do Wi-Fi, use o inicializador de rede.';
      status.className = 'mobile-url-status is-warning';
      if (badge) {
        badge.classList.remove('is-secure');
        badge.classList.add('is-warning');
      }
    }
  }

  async function abrir() {
    ultimoFoco = document.activeElement;
    modal.hidden = false;
    document.body.classList.add('mobile-modal-open');
    await detectar();
  }

  function fechar() {
    modal.hidden = true;
    document.body.classList.remove('mobile-modal-open');
    ultimoFoco?.focus?.();
  }

  trigger.addEventListener('click', abrir);

  if (detectAgain) {
    detectAgain.addEventListener('click', async () => {
      detectAgain.disabled = true;
      try {
        await detectar();
      } finally {
        detectAgain.disabled = false;
      }
    });
  }

  if (copyButton) {
    copyButton.addEventListener('click', async () => {
      if (!endereco) return;
      try {
        await navigator.clipboard.writeText(endereco);
        const legenda = copyButton.querySelector('span');
        if (legenda) {
          legenda.textContent = 'Link copiado';
          window.setTimeout(() => { legenda.textContent = 'Copiar link de acesso'; }, 1800);
        }
      } catch (_) {
        if (status) status.textContent = `Copie o endereço acima: ${endereco}`;
      }
    });
  }

  modal.addEventListener('click', (event) => {
    if (event.target.closest('[data-mobile-close]')) fechar();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modal.hidden) fechar();
  });
})();
