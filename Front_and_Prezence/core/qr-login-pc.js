(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const modal = $('qrLoginModal'), trigger = $('qrLoginTrigger');
  if (!modal || !trigger || !window.PrezenceQRCode) return;
  const api = (window.PREZENCE_API_URL || `${location.protocol}//${location.hostname}:8080`).replace(/\/+$/, '');
  let desafio = null, timer = null, janelaExpirou = false, geracao = 0, consultando = false;

  function status(texto) { $('qrLoginStatus').textContent = texto; }
  function urlRede() {
    let host = '';
    try {
      const config = JSON.parse(localStorage.getItem('prezence.mobile-access-host.v2') || 'null');
      if (config?.url) host = new URL(config.url).origin;
    } catch (_) {}
    if (!host && window.PrezenceNetwork?.url) {
      try { host = new URL(window.PrezenceNetwork.url).origin; } catch (_) {}
    }
    if (!host) host = location.origin;
    return host;
  }
  function validarOrigem(texto) {
    const url = new URL(texto);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
      throw new Error('Informe apenas a origem: http://IP-DO-WIFI:5500');
    }
    if (['localhost', '127.0.0.1', '0.0.0.0'].includes(url.hostname)) {
      throw new Error('No celular, localhost aponta para o próprio aparelho. Use o IP do Wi-Fi do PC.');
    }
    return url.origin;
  }
  function desenharQR(texto) {
    const qr = new window.PrezenceQRCode.QRCode(0, window.PrezenceQRCode.ErrorCorrectLevel.M);
    qr.addData(texto); qr.make();
    const count = qr.getModuleCount(), modulo = Math.max(3, Math.floor(236/(count+8)));
    const lado = (count+8)*modulo, canvas = $('qrLoginCanvas');
    canvas.width = lado; canvas.height = lado; canvas.hidden = false;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0,0,lado,lado);
    ctx.fillStyle = '#10112a';
    for (let y=0;y<count;y++) for(let x=0;x<count;x++) if(qr.isDark(y,x)) ctx.fillRect((x+4)*modulo,(y+4)*modulo,modulo,modulo);
  }
  async function enviar(rota, dados) {
    const r = await fetch(`${api}/auth/qr/${rota}`, {
      method: 'POST', headers: {'Content-Type':'application/json'},
      cache:'no-store', body: JSON.stringify(dados || {})
    });
    if (!r.ok) throw new Error(r.status===410 ? 'Este QR expirou.' : `API indisponível ou erro ${r.status}.`);
    return r.status===204?null:r.json();
  }
  function parar() { if(timer) { clearInterval(timer); timer=null; } }
  async function cancelar() {
    parar(); const atual=desafio; desafio=null;
    if (atual) try { await enviar('cancelar',{id:atual.id,segredoPc:atual.segredoPc}); } catch(_) {}
  }
  function sessaoPc(usuario) {
    if (!usuario?.token || !usuario?.id) throw new Error('Resposta inválida do servidor.');
    sessionStorage.setItem('usuario', JSON.stringify(usuario));
    localStorage.removeItem('usuario');
    const perfil=String(usuario.perfil||'').toLowerCase();
    const destinos={aluno:'aluno/tela-inicial-aluno.html',professor:'professor/tela-inicial-professor.html',gestor:'gestor/tela_inicial_gestor.html'};
    if (!destinos[perfil]) throw new Error('Perfil desconhecido: '+perfil);
    window.location.assign(destinos[perfil]);
  }
  async function conferir() {
    const atual = desafio;
    if (!atual || modal.hidden || janelaExpirou || consultando) return;
    if (Date.now() >= atual.expiraEm) {
      janelaExpirou=true; parar(); status('QR expirado. Clique em Atualizar QR.'); return;
    }
    consultando = true;
    try {
      const resp = await enviar('status',{id:atual.id,segredoPc:atual.segredoPc});
      if (desafio !== atual) return;
      if (resp.estado==='APROVADO') {
        parar(); status('Autorizado! Entrando...');
        const usuario = await enviar('consumir',{id:atual.id,segredoPc:atual.segredoPc});
        if (desafio === atual) sessaoPc(usuario);
      } else if (resp.estado !== 'PENDENTE') { parar(); status('QR indisponível. Gere outro.'); }
    } catch (e) { if (desafio===atual) status('Não foi possível consultar o servidor: '+e.message); }
    finally { consultando = false; }
  }
  async function criar() {
    const minhaGeracao = ++geracao;
    await cancelar();
    if (minhaGeracao !== geracao) return;
    $('qrLoginCanvas').hidden = true; $('qrLoginCodigo').textContent='------'; janelaExpirou=false;
    let origem;
    try { origem=validarOrigem($('qrLoginEndereco').value.trim()); }
    catch(e) { status(e.message); return; }
    status('Gerando QR temporário...');
    try {
      const novo=await enviar('criar');
      if(modal.hidden || minhaGeracao !== geracao) { await enviar('cancelar',{id:novo.id,segredoPc:novo.segredoPc}); return; }
      desafio=novo;
      const caminho = `${origem}/qr/autorizar.html?id=${encodeURIComponent(novo.id)}&codigo=${encodeURIComponent(novo.codigoConferencia)}`;
      desenharQR(caminho);
      $('qrLoginCodigo').textContent=novo.codigoConferencia;
      status('No app do celular: Perfil → Entrar no PC → Escanear. Confira o código. Válido por 2 minutos.');
      timer=setInterval(conferir,1800);
    } catch(e) { status('Erro ao criar QR: '+e.message); }
  }
  function abrir() {
    modal.hidden=false;
    $('qrLoginEndereco').value=urlRede();
    void criar();
  }
  function fechar() { ++geracao; modal.hidden=true; void cancelar(); }
  trigger.addEventListener('click', abrir);
  $('qrLoginAtualizar').addEventListener('click', ()=>void criar());
  $('qrLoginCancelar').addEventListener('click', fechar);
  modal.addEventListener('click', e => { if (e.target.closest('[data-qr-login-fechar]')) fechar(); });
  document.addEventListener('keydown', e => { if(e.key==='Escape' && !modal.hidden) fechar(); });
  window.addEventListener('pagehide', ()=>{ parar(); });
})();
