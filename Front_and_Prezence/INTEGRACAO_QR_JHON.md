# Integração do QR Code do Jhon

Este patch foi construído sobre a versão atual de `Front_and_Prezence` que correspondia à `main`.

## O que foi integrado

- QR Code local para abrir o portal PreZence no celular.
- Modal de acesso mobile e cópia do link.
- `runtime-config.js` para apontar a API Spring e o serviço Python sem hardcode no JavaScript.
- URLs de API compatíveis com o protocolo/host do ambiente e com configuração explícita.
- Teste sintético do QR em `scripts/test-qr.py`.

## Importante

O QR Code do pacote do Jhon é **QR de acesso ao site**, não QR de confirmação de presença. A presença continua sendo tratada pelos fluxos atuais do professor/aluno e pela biometria facial.

## Configuração opcional

Em `Front_and_Prezence/core/runtime-config.js`, deixe vazio para desenvolvimento na mesma máquina/rede ou configure endereços públicos quando necessário:

```js
window.PREZENCE_API_URL = "";
window.PREZENCE_BIOMETRIA_URL = "";
```

Não coloque JWT, senha ou chave interna nesse arquivo, pois ele é público no navegador.
