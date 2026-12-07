package prezence.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import prezence.dto.auth.LoginResponseDTO;
import prezence.model.Usuario;
import prezence.repository.UsuarioRepository;
import prezence.security.JwtService;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Login do mobile a partir de uma sessão já autenticada no computador.
 * O QR contém somente id + segredo descartável; nunca contém JWT.
 * Desafios ficam em memória, expiram rapidamente e só podem ser consumidos uma vez.
 */
@Service
public class LoginQrMobileService {
    private static final long VALIDADE_MILLIS = 60_000L;
    private static final int LIMITE_DESAFIOS = 150;

    private final SecureRandom aleatorio = new SecureRandom();
    private final Map<String, Desafio> desafios = new ConcurrentHashMap<>();
    private final UsuarioRepository usuarios;
    private final JwtService jwt;

    public LoginQrMobileService(UsuarioRepository usuarios, JwtService jwt) {
        this.usuarios = usuarios;
        this.jwt = jwt;
    }

    private static class Desafio {
        final String segredoMobile;
        final Integer usuarioId;
        final long expiraEm;
        boolean utilizado;

        Desafio(String segredoMobile, Integer usuarioId, long expiraEm) {
            this.segredoMobile = segredoMobile;
            this.usuarioId = usuarioId;
            this.expiraEm = expiraEm;
        }
    }

    public record Criacao(String id, String segredoMobile, long expiraEm) {}

    private String aleatorioUrl(int quantidade) {
        byte[] bytes = new byte[quantidade];
        aleatorio.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private void limparExpirados() {
        long agora = System.currentTimeMillis();
        desafios.entrySet().removeIf(e -> e.getValue().expiraEm <= agora || e.getValue().utilizado);
    }

    private Usuario usuarioAtivo(Integer usuarioId) {
        if (usuarioId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Entre na conta no computador antes de gerar o QR.");
        }

        Usuario usuario = usuarios.findById(usuarioId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Conta nao encontrada."));

        if (!Boolean.TRUE.equals(usuario.getAtivo()) || usuario.getPerfil() == null || usuario.getPerfil().getNome() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Conta inativa ou sem perfil de acesso.");
        }

        return usuario;
    }

    public synchronized Criacao criar(Integer usuarioId) {
        Usuario usuario = usuarioAtivo(usuarioId);
        limparExpirados();

        if (desafios.size() >= LIMITE_DESAFIOS) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Muitos QR Codes ativos. Aguarde alguns segundos e tente novamente.");
        }

        String id = aleatorioUrl(24);              // 32 chars base64url
        String segredoMobile = aleatorioUrl(32);  // 43 chars base64url
        long expiraEm = System.currentTimeMillis() + VALIDADE_MILLIS;

        desafios.put(id, new Desafio(segredoMobile, usuario.getId(), expiraEm));
        return new Criacao(id, segredoMobile, expiraEm);
    }

    private Desafio localizar(String id) {
        if (id == null || !id.matches("[A-Za-z0-9_-]{32}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "QR Code invalido.");
        }

        Desafio desafio = desafios.get(id);
        if (desafio == null || desafio.expiraEm <= System.currentTimeMillis()) {
            if (desafio != null) desafios.remove(id, desafio);
            throw new ResponseStatusException(HttpStatus.GONE, "QR Code expirado. Gere outro no computador.");
        }

        return desafio;
    }

    public LoginResponseDTO consumir(String id, String segredoMobile) {
        Desafio desafio = localizar(id);

        synchronized (desafio) {
            if (desafio.utilizado) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Este QR Code ja foi utilizado.");
            }

            if (segredoMobile == null || !MessageDigest.isEqual(
                    desafio.segredoMobile.getBytes(StandardCharsets.US_ASCII),
                    segredoMobile.getBytes(StandardCharsets.US_ASCII))) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "QR Code invalido para este acesso.");
            }

            Usuario usuario = usuarioAtivo(desafio.usuarioId);

            // Marca e remove antes de devolver a sessão: consumo único mesmo sob concorrência.
            desafio.utilizado = true;
            desafios.remove(id, desafio);

            return new LoginResponseDTO(
                    usuario.getId(),
                    usuario.getNome(),
                    usuario.getEmail(),
                    usuario.getPerfil().getNome(),
                    jwt.gerarToken(usuario)
            );
        }
    }

    public void cancelar(String id, Integer usuarioId) {
        Desafio desafio = localizar(id);

        synchronized (desafio) {
            if (!desafio.usuarioId.equals(usuarioId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Este QR Code pertence a outra sessao.");
            }
            desafio.utilizado = true;
            desafios.remove(id, desafio);
        }
    }
}
