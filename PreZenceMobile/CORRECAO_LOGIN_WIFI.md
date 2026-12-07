# Correção do login mobile por Wi-Fi

O ZIP recebido continha `.env` com `EXPO_PUBLIC_API_URL=http:// :8080`, portanto o app não tinha um destino válido para o backend.

Mudanças:
- `src/services/api.ts`: em desenvolvimento no Android/iOS, usa automaticamente o host do Metro/Expo e a porta 8080 do backend.
- `configurar_wifi.ps1`: detecta e valida o IPv4 da interface Wi-Fi ativa.
- `INICIAR_MOBILE_WIFI.bat`: atualiza o `.env` e inicia o Expo pela LAN na porta 8082, evitando o conflito observado na 8081.
- `.env`: removido o endereço inválido.
- removidos `.expo` e `biometria-python/.venv` do pacote, pois são artefatos locais.

Teste recomendado:
1. Inicie o Spring Boot na porta 8080.
2. Execute `INICIAR_MOBILE_WIFI.bat`.
3. Abra o projeto no Expo Go/dev build e observe no terminal/log: `API ativa: http://<IP-WIFI>:8080`.
4. Teste o login normal antes do QR de autenticação.
