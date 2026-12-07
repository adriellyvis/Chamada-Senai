/* Autorizacao na guia ja logada, sem compartilhar JWT entre guias. */
(function () {
  'use strict';
  if (!('BroadcastChannel' in window)) return;
  const canal = new BroadcastChannel('prezence-qr-login-etapa2a');
  const api = (window.PREZENCE_API_URL || `${location.protocol}//${location.hostname}:8080`).replace(/\/+$/, '');
  let ocupado = false;

  function lerSessao() {
    try {
      const u = JSON.parse(sessionStorage.getItem('usuario') || localStorage.getItem('usuario') || 'null');
      return u?.id && u?.token ? u : null;
    } catch (_) { return null; }
  }
  function modalDeConfirmacao(usuario, id) {
    const fundo = document.createElement('div');
    fundo.setAttribute('role', 'dialog');
    fundo.setAttribute('aria-modal', 'true');
    fundo.setAttribute('aria-label', 'Autorizar computador no PreZence');
    fundo.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:18px;background:#080a26cb';
    const caixa = document.createElement('div');
    caixa.style.cssText = 'width:min(440px,100%);background:#fff;color:#202338;border-radius:18px;padding:23px;font:15px system-ui,Arial,sans-serif;box-shadow:0 16px 48px #0005';
    const titulo = document.createElement('h2'); titulo.textContent = 'Autorizar login no computador?'; titulo.style.marginTop = '0';
    const texto = document.createElement('p');
    texto.textContent = `Conta: ${usuario.nome || usuario.email}. Confirme somente se você iniciou o login no PC. Digite os 6 dígitos mostrados na tela do computador.`;
    texto.style.lineHeight = '1.5';
    const campo = document.createElement('input');
    campo.inputMode = 'numeric'; campo.maxLength = 6; campo.placeholder = '000000';
    campo.autocomplete = 'one-time-code'; campo.setAttribute('aria-label', 'Código mostrado no computador');
    campo.style.cssText = 'width:100%;padding:12px;border:1px solid #bbb;border-radius:9px;text-align:center;font-size:23px;letter-spacing:5px';
    const aviso = document.createElement('p'); aviso.setAttribute('role', 'status'); aviso.style.cssText = 'min-height:23px;font-size:13px;color:#b53a44';
    const aprovar = document.createElement('button'); aprovar.textContent = 'Autorizar este computador';
    const cancelar = document.createElement('button'); cancelar.textContent = 'Cancelar';
    for (const b of [aprovar,cancelar]) b.style.cssText = 'padding:11px;border:0;border-radius:9px;cursor:pointer;font-weight:700;flex:1';
    aprovar.style.background='#5350c5'; aprovar.style.color='#fff';
    cancelar.style.background='#ededf4'; cancelar.style.color='#32334c';
    const acoes = document.createElement('div'); acoes.style.cssText='display:flex;gap:10px';
    acoes.append(aprovar,cancelar);
    caixa.append(titulo,texto,campo,aviso,acoes); fundo.append(caixa); document.body.append(fundo);
    campo.focus();
    const finalizar = resultado => { fundo.remove(); ocupado=false; canal.postMessage({tipo:'RESPOSTA_APROVACAO',id,resultado}); };
    cancelar.onclick = ()=>finalizar('cancelado');
    aprovar.onclick = async ()=>{
      const codigo = campo.value.trim();
      if (!/^\d{6}$/.test(codigo)) { aviso.textContent='Informe os seis dígitos do PC.';return; }
      aprovar.disabled=true; aviso.textContent='Autorizando...';
      try {
        const resposta = await fetch(`${api}/auth/qr/aprovar`, {
          method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','Authorization':`Bearer ${usuario.token}`},
          body:JSON.stringify({id,codigoConferencia:codigo})
        });
        if (!resposta.ok) throw new Error(resposta.status===410?'QR expirou.':`Falha ao autorizar (${resposta.status}).`);
        finalizar('aprovado');
      } catch (e) { aviso.textContent=e.message; aprovar.disabled=false; }
    };
  }
  canal.onmessage = event => {
    const pedido = event.data;
    if (!pedido || pedido.tipo !== 'SOLICITAR_APROVACAO' || !/^[A-Za-z0-9_-]{32}$/.test(pedido.id || '') || ocupado) return;
    const usuario = lerSessao();
    if (!usuario) return;
    ocupado=true;
    modalDeConfirmacao(usuario,pedido.id);
  };
})();
