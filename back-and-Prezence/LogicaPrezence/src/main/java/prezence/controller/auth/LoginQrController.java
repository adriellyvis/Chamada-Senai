package prezence.controller.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.NotBlank;
import prezence.dto.auth.LoginResponseDTO;
import prezence.service.LoginQrService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Endpoints do login QR: cinco operacoes publicas sem token e aprovacao autenticada. */
@RestController
@RequestMapping("/auth/qr")
public class LoginQrController {
    private final LoginQrService qr;

    public LoginQrController(LoginQrService qr) { this.qr = qr; }

    public record PedidoPc(String id, String segredoPc) {}
    public record PedidoAprovacao(String id, String codigoConferencia) {}

    @PostMapping("/criar")
    public LoginQrService.Criacao criar() { return qr.criar(); }

    @GetMapping("/detalhe")
    public LoginQrService.Detalhe detalhe(@RequestParam String id) { return qr.detalhe(id); }

    @PostMapping("/status")
    public LoginQrService.Estado status(@RequestBody PedidoPc pedido) {
        return qr.consultar(pedido.id(), pedido.segredoPc());
    }

    @PostMapping("/consumir")
    public LoginResponseDTO consumir(@RequestBody PedidoPc pedido) {
        return qr.consumir(pedido.id(), pedido.segredoPc());
    }

    @PostMapping("/cancelar")
    public ResponseEntity<Void> cancelar(@RequestBody PedidoPc pedido) {
        qr.cancelar(pedido.id(), pedido.segredoPc());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/aprovar")
    public ResponseEntity<Void> aprovar(@RequestBody PedidoAprovacao pedido, HttpServletRequest request) {
        Object usuarioId = request.getAttribute("usuarioId");
        if (!(usuarioId instanceof Integer)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Entre na conta antes de autorizar.");
        }
        qr.aprovar(pedido.id(), pedido.codigoConferencia(), (Integer) usuarioId);
        return ResponseEntity.noContent().build();
    }
}
