package prezence.config;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.SocketException;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * CORS do portal web. Uma unica fonte para Spring Security e MVC.
 *
 * O telefone acessa, por exemplo, http://10.110.22.41:5500 e chama a API
 * http://10.110.22.41:8080. Isso e cross-origin (portas diferentes).
 *
 * As origens permitidas sao EXATAMENTE os IPs IPv4 ativos deste computador,
 * nas portas usadas no desenvolvimento (5500/5501), alem de localhost.
 * Reinicie o Spring Boot apos trocar de rede para atualizar a lista.
 */
@Configuration
public class CorsConfig {

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(obterOrigensPermitidas());
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept"));
        config.setAllowCredentials(false); // JWT vai em Authorization, nao em cookies.
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    private static List<String> obterOrigensPermitidas() {
        Set<String> origens = new LinkedHashSet<>();
        origens.add("http://localhost:*");
        origens.add("http://127.0.0.1:*");

        try {
            Enumeration<NetworkInterface> interfaces = NetworkInterface.getNetworkInterfaces();
            while (interfaces != null && interfaces.hasMoreElements()) {
                NetworkInterface iface = interfaces.nextElement();
                if (!iface.isUp() || iface.isLoopback()) continue;

                Enumeration<InetAddress> enderecos = iface.getInetAddresses();
                while (enderecos.hasMoreElements()) {
                    InetAddress endereco = enderecos.nextElement();
                    if (!(endereco instanceof Inet4Address) || endereco.isLoopbackAddress()) continue;
                    String host = endereco.getHostAddress();
                    origens.add("http://" + host + ":5500");
                    origens.add("http://" + host + ":5501");
                }
            }
        } catch (SocketException e) {
            // Permite localhost mesmo que o SO nao disponibilize as interfaces.
            System.err.println("[PreZence] Nao foi possivel listar os IPs locais para CORS: " + e.getMessage());
        }

        // Para ambiente com proxy/dominio ou outro host de desenvolvimento.
        // Variavel opcional, EX.: PREZENCE_CORS_ORIGENS_EXTRAS=http://meu-host:5500
        String extras = System.getenv("PREZENCE_CORS_ORIGENS_EXTRAS");
        if (extras != null && !extras.isBlank()) {
            for (String origem : extras.split(",")) {
                String limpa = origem.trim();
                // Nao aceitar coringa universal: preserva escopo do CORS.
                if (!limpa.isEmpty() && !limpa.equals("*")) origens.add(limpa);
            }
        }

        System.out.println("[PreZence] Origens web permitidas no CORS: " + origens);
        return new ArrayList<>(origens);
    }
}
