import { abrirDashboard } from "../gestor/js/dashboard/dashboard.js";
import { abrirAlunos } from "../gestor/js/alunos/alunos.js";
import { abrirTurmas } from "../gestor/js/turmas/turmas.js";
import { abrirOcorrencias } from "../gestor/js/ocorrencias/ocorrencias.js";

export function iniciarRouter() {

  document
    .getElementById("menuDashboard")
    ?.addEventListener("click", function () {
      sessionStorage.setItem("prezence:gestor:pagina-atual", "dashboard");
      abrirDashboard(this);
    });

  document
    .getElementById("menuAlunos")
    ?.addEventListener("click", function () {
      sessionStorage.setItem("prezence:gestor:pagina-atual", "alunos");
      abrirAlunos(this);
    });

  document
    .getElementById("menuTurmas")
    ?.addEventListener("click", function () {
      sessionStorage.setItem("prezence:gestor:pagina-atual", "turmas");
      abrirTurmas(this);
    });

  document
    .getElementById("menuAgenda")
    ?.addEventListener("click", function () {
      sessionStorage.setItem("prezence:gestor:pagina-atual", "agenda");
      const botao = this;
      const conteudo = document.getElementById("conteudoPrincipal");
      if (conteudo) conteudo.innerHTML = '<div class="agenda-escolar"><p class="ae-loading">Abrindo agenda...</p></div>';
      // Importação sob demanda: falhas nos arquivos da agenda não impedem o restante do portal de iniciar.
      import("../gestor/js/agenda/agenda.js")
        .then(({ abrirAgendaGestor }) => abrirAgendaGestor(botao))
        .catch(erro => {
          console.error("Falha ao abrir a Agenda do gestor:", erro);
          if (conteudo) conteudo.innerHTML = `<section class="agenda-escolar"><div class="ae-falha" role="alert"><strong>A Agenda não pôde ser aberta.</strong><p>Verifique se a pasta core e os arquivos gestor/js/agenda/agenda.js foram instalados no mesmo projeto. Atualize a página após corrigir os arquivos.</p><button class="ae-btn ae-btn-secundario" type="button" onclick="location.reload()">Recarregar página</button></div></section>`;
        });
    });

  document
    .getElementById("menuOcorrencias")
    ?.addEventListener("click", function () {
      sessionStorage.setItem("prezence:gestor:pagina-atual", "ocorrencias");
      abrirOcorrencias(this);
    });

}
