package prezence.controller.auth;

import jakarta.servlet.http.HttpServletRequest;
import prezence.dto.auth.LoginResponseDTO;
import prezence.service.LoginQrMobileService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/auth/qr-mobile")
public class LoginQrMobileController {
    private final LoginQrMobileService qrMobile;

    public LoginQrMobileController(LoginQrMobileService qrMobile) {
        this.qrMobile = qrMobile;
    }

    public record PedidoConsumo(String id, String segredoMobile) {}
    public record PedidoCancelamento(String id) {}

    private Integer usuarioId(HttpServletRequest request) {
        Object usuarioId = request.getAttribute("usuarioId");
        if (!(usuarioId instanceof Integer)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessao do computador invalida ou expirada.");
        }
        return (Integer) usuarioId;
    }

    @PostMapping("/criar")
    public LoginQrMobileService.Criacao criar(HttpServletRequest request) {
        return qrMobile.criar(usuarioId(request));
    }

    /** Publica: o segredo curto do QR funciona como credencial descartável. */
    @PostMapping("/consumir")
    public LoginResponseDTO consumir(@RequestBody PedidoConsumo pedido) {
        return qrMobile.consumir(pedido.id(), pedido.segredoMobile());
    }

    @PostMapping("/cancelar")
    public ResponseEntity<Void> cancelar(@RequestBody PedidoCancelamento pedido, HttpServletRequest request) {
        qrMobile.cancelar(pedido.id(), usuarioId(request));
        return ResponseEntity.noContent().build();
    }
}
