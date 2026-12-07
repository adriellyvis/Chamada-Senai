package prezence.service;

import prezence.dto.auth.LoginResponseDTO;
import prezence.model.Usuario;
import prezence.repository.UsuarioRepository;
import prezence.security.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Etapa 2A: autorizacao de um navegador de PC por um celular autenticado.
 * Desafios em memoria, expiram em 120 segundos e se perdem no reinicio.
 * Jamais inclui JWT no QR Code. Preparado para UMA instancia do backend.
 */
@Service
public class LoginQrService {
    private static final long VALIDADE_MILLIS = 120_000L;
    private static final int LIMITE_DESAFIOS = 150;
    private final SecureRandom aleatorio = new SecureRandom();
    private final Map<String, Desafio> desafios = new ConcurrentHashMap<>();
    private final UsuarioRepository usuarios;
    private final JwtService jwt;

    public LoginQrService(UsuarioRepository usuarios, JwtService jwt) {
        this.usuarios = usuarios;
        this.jwt = jwt;
    }

    private static class Desafio {
        final String segredoPc;
        final String codigoConferencia;
        final long expiraEm;
        String estado = "PENDENTE";
        Integer usuarioAprovador;
        Desafio(String segredoPc, String codigoConferencia, long expiraEm) {
            this.segredoPc = segredoPc;
            this.codigoConferencia = codigoConferencia;
            this.expiraEm = expiraEm;
        }
    }

    public record Criacao(String id, String segredoPc, String codigoConferencia, long expiraEm) {}
    public record Estado(String estado, long expiraEm) {}
    public record Detalhe(long expiraEm, String estado) {}

    private String aleatorioUrl(int quantidade) {
        byte[] bytes = new byte[quantidade];
        aleatorio.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private void limparExpirados() {
        long agora = System.currentTimeMillis();
        desafios.entrySet().removeIf(entrada -> entrada.getValue().expiraEm <= agora);
    }

    public synchronized Criacao criar() {
        limparExpirados();
        if (desafios.size() >= LIMITE_DESAFIOS) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Muitas tentativas de login por QR. Tente novamente em alguns minutos.");
        }
        String id = aleatorioUrl(24);
        String segredoPc = aleatorioUrl(32);
        String conferencia = String.format("%06d", aleatorio.nextInt(1_000_000));
        long expira = System.currentTimeMillis() + VALIDADE_MILLIS;
        desafios.put(id, new Desafio(segredoPc, conferencia, expira));
        return new Criacao(id, segredoPc, conferencia, expira);
    }

    private Desafio localizar(String id) {
        if (id == null || !id.matches("[A-Za-z0-9_-]{32}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "QR Code invalido.");
        }
        Desafio d = desafios.get(id);
        if (d == null || d.expiraEm <= System.currentTimeMillis()) {
            if (d != null) desafios.remove(id, d);
            throw new ResponseStatusException(HttpStatus.GONE, "QR Code expirado. Gere outro no computador.");
        }
        return d;
    }

    private Desafio localizarPc(String id, String segredo) {
        Desafio d = localizar(id);
        if (segredo == null || !MessageDigest.isEqual(
                d.segredoPc.getBytes(StandardCharsets.US_ASCII),
                segredo.getBytes(StandardCharsets.US_ASCII))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Este computador nao pode consultar o QR.");
        }
        return d;
    }

    public Detalhe detalhe(String id) {
        Desafio d = localizar(id);
        synchronized (d) {
            return new Detalhe(d.expiraEm,
                    d.estado.equals("PENDENTE") ? "PENDENTE" : "INDISPONIVEL");
        }
    }

    public Estado consultar(String id, String segredoPc) {
        Desafio d = localizarPc(id, segredoPc);
        synchronized (d) { return new Estado(d.estado, d.expiraEm); }
    }

    public void aprovar(String id, String conferenciaInformada, Integer usuarioId) {
        Desafio d = localizar(id);
        if (usuarioId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Entre no celular antes de autorizar.");
        }
        Usuario u = usuarios.findById(usuarioId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Conta nao encontrada."));
        if (!Boolean.TRUE.equals(u.getAtivo()) || u.getPerfil() == null || u.getPerfil().getNome() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Conta sem permissao para autorizar login.");
        }
        synchronized (d) {
            if (!"PENDENTE".equals(d.estado)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Este QR ja foi utilizado ou cancelado.");
            }
            if (conferenciaInformada == null ||
                    !MessageDigest.isEqual(d.codigoConferencia.getBytes(StandardCharsets.US_ASCII),
                        conferenciaInformada.getBytes(StandardCharsets.US_ASCII))) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Codigo de conferencia nao corresponde ao computador.");
            }
            d.usuarioAprovador = usuarioId;
            d.estado = "APROVADO";
        }
    }

    public LoginResponseDTO consumir(String id, String segredoPc) {
        Desafio d = localizarPc(id, segredoPc);
        synchronized (d) {
            if (!"APROVADO".equals(d.estado)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "QR ainda nao autorizado ou ja utilizado.");
            }
            Usuario usuario = usuarios.findById(d.usuarioAprovador)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Conta indisponivel."));
            if (!Boolean.TRUE.equals(usuario.getAtivo()) || usuario.getPerfil() == null || usuario.getPerfil().getNome() == null) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Conta inativa ou sem perfil.");
            }
            // O consumo e atomico; nunca devolvemos duas sessoes para o mesmo desafio.
            d.estado = "UTILIZADO";
            desafios.remove(id, d);
            return new LoginResponseDTO(usuario.getId(), usuario.getNome(), usuario.getEmail(),
                    usuario.getPerfil().getNome(), jwt.gerarToken(usuario));
        }
    }

    public void cancelar(String id, String segredoPc) {
        Desafio d = localizarPc(id, segredoPc);
        synchronized (d) { d.estado = "CANCELADO"; desafios.remove(id, d); }
    }
}
