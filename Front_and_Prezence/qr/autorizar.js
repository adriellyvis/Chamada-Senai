(function () {
  'use strict';
  const $=id=>document.getElementById(id);
  const id=new URLSearchParams(location.search).get('id');
  const api=(window.PREZENCE_API_URL || `${location.protocol}//${location.hostname}:8080`).replace(/\/+$/,'');
  let usuario=null, expiraEm=0;
  const msg=texto=>{$('mensagem').textContent=texto;};

  function obterSessao() {
    try {
      const u=JSON.parse(sessionStorage.getItem('usuario') || localStorage.getItem('usuario') || 'null');
      return u?.id && typeof u?.token==='string' && u.token ? u : null;
    } catch(_) { return null; }
  }
  async function lerJSON(response) {
    let body=null; try { body=await response.json(); } catch(_) {}
    if (!response.ok) {
      const mensagens={400:'QR Code inválido.',401:'Sessão expirada. Faça login novamente.',403:'Acesso negado.',409:'Este QR já foi utilizado.',410:'QR Code expirado. Gere outro no computador.'};
      const e=new Error(mensagens[response.status] || 'Erro de comunicação com o backend ('+response.status+').');
      e.status=response.status; throw e;
    }
    return body;
  }
  async function iniciar() {
    if (!id || !/^[A-Za-z0-9_-]{32}$/.test(id)) { msg('QR Code inválido.');return; }
    try {
      const detalhe=await lerJSON(await fetch(`${api}/auth/qr/detalhe?id=${encodeURIComponent(id)}`,{cache:'no-store'}));
      expiraEm=detalhe.expiraEm;
      if(detalhe.estado!=='PENDENTE') { msg('Este QR já foi usado ou cancelado.');return; }
      usuario=obterSessao();
      if (!usuario) {
        $('qrLoginNecessario').hidden=false;
        const param=`?qr=${encodeURIComponent(id)}`;
        $('loginAluno').href='../login/area-login-aluno.html'+param;
        $('loginProfessor').href='../login/area-login-professor.html'+param;
        $('loginGestor').href='../login/area-login-gestor.html'+param;
        msg('Para autorizar, faça login nesta aba. Depois você voltará automaticamente.');
        return;
      }
      $('qrConta').textContent=`Conta: ${usuario.nome||'Usuário'} (${usuario.perfil||'perfil não identificado'})`;
      $('qrDetalhes').hidden=false;
      msg('Digite exatamente os seis dígitos mostrados no PC.');
    } catch(e) {msg(e.message==='Failed to fetch'?'Não foi possível alcançar a API. Verifique a rede.':e.message);}
  }
  $('qrForm').addEventListener('submit',async ev=>{
    ev.preventDefault();
    if (Date.now()>=expiraEm) { msg('QR expirado. Gere outro no computador.'); return; }
    const codigo=$('codigo').value.trim();
    if(!/^\d{6}$/.test(codigo)) { msg('Informe o código de seis dígitos mostrado no PC.');return; }
    $('autorizar').disabled=true;
    try {
      const r=await fetch(`${api}/auth/qr/aprovar`,{
        method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','Authorization':`Bearer ${usuario.token}`},
        body:JSON.stringify({id,codigoConferencia:codigo})
      });
      await lerJSON(r);
      $('qrDetalhes').hidden=true;
      msg('Computador autorizado! A conta será aberta no PC. Você pode fechar esta página.');
    } catch(e) {
      if(e.status===401) {
        sessionStorage.removeItem('usuario'); localStorage.removeItem('usuario');
        $('qrDetalhes').hidden=true;
        $('qrLoginNecessario').hidden=false;
        const param=`?qr=${encodeURIComponent(id)}`;
        $('loginAluno').href='../login/area-login-aluno.html'+param;
        $('loginProfessor').href='../login/area-login-professor.html'+param;
        $('loginGestor').href='../login/area-login-gestor.html'+param;
      }
      msg(e.message);
      $('autorizar').disabled=false;
    }
  });
  $('usarAbaLogada').addEventListener('click',()=>{
    if (!('BroadcastChannel' in window)) {msg('Este navegador não permite comunicação entre abas. Entre nesta aba usando seu perfil.');return;}
    const canal=new BroadcastChannel('prezence-qr-login-etapa2a');
    const temporizador=setTimeout(()=>{
      msg('Nenhuma aba conectada respondeu. Abra o PreZence na aba onde está logado ou entre nesta página.');
      canal.close();
    },18000);
    canal.onmessage=event=>{
      const r=event.data;
      if(r?.tipo!=='RESPOSTA_APROVACAO' || r.id!==id) return;
      clearTimeout(temporizador);canal.close();
      if(r.resultado==='aprovado') msg('Computador autorizado na aba conectada. Pode fechar esta página.');
      else if(r.resultado==='cancelado') msg('Autorização cancelada.');
      else msg('Não foi possível autorizar. Confira o código e a conexão.');
    };
    canal.postMessage({tipo:'SOLICITAR_APROVACAO',id});
    msg('Volte para a outra aba do PreZence no celular e confirme a autorização.');
  });
  void iniciar();
})();
