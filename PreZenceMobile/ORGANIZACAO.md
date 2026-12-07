# Limpeza e organização do PreZenceMobile

Este pacote contém somente a **implementação principal** do aplicativo móvel, proveniente do ZIP `PreZenceMobile.zip` enviado em 16/11/2026.

- Removida a pasta aninhada `PreZenceMobile_BIOMETRIA_FIX/`, que é uma implementação anterior e não é importada pelo projeto principal.
- Preservados `src/`, `App.tsx`, configurações Expo, dependências declaradas (`package.json` / `package-lock.json`), código Python oficial de biometria e seus modelos ONNX.
- Removidos os diretórios `.venv/`, `.expo/`, arquivos `.pyc`, o `.env` local e caches gerados.
- Não removemos o Node.js do computador; `node_modules/` não faz parte do pacote e pode ser reinstalado.
- Para configurar: copie `.env.example` para `.env` e ajuste endereços. Para instalar dependências, execute `npm ci` dentro de `PreZenceMobile/`.
- O backend Spring Boot e o banco não estão incluídos **neste ZIP standalone**. O código mobile principal utiliza o serviço facial `POST /verificar-face` e o backend Spring.

**Atenção:** o serviço Python atualmente traz uma chave interna escrita no código-fonte, que precisa ser migrada para configuração segura junto com a chave do backend antes de publicação. Não houve alteração nessa integração nesta limpeza para evitar quebra de compatibilidade.

O código foi verificado estruturalmente e passou por checagem de sintaxe Python, mas a execução integrada (Expo + Spring + MySQL + câmera) ainda precisa ser testada no ambiente de desenvolvimento.
