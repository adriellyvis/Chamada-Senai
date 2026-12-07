"""Servidor local do PreZence com URLs amigaveis.

Os arquivos fisicos nao precisam ser renomeados. Ex.:
  /login/aluno -> /login/area-login-aluno.html

Executar: py server_rede.py
"""
import json
import subprocess
import re
import sys
import os
import socket
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

PASTA = Path(__file__).resolve().parent
PORTA = int(os.environ.get('PREZENCE_PORTA', '5500'))

# URL publica -> arquivo real. Os arquivos do projeto permanecem com os nomes atuais.
ROTAS_PUBLICAS = {
    '/': '/index.html',
    '/login/aluno': '/login/area-login-aluno.html',
    '/login/professor': '/login/area-login-professor.html',
    '/login/gestor': '/login/area-login-gestor.html',
    '/login/recuperar-senha': '/login/recuperar-senha.html',
    '/ajuda': '/login/suporte.html',
    '/aluno': '/aluno/tela-inicial-aluno.html',
    '/aluno/inicio': '/aluno/tela-inicial-aluno.html',
    '/professor': '/professor/tela-inicial-professor.html',
    '/professor/inicio': '/professor/tela-inicial-professor.html',
    '/professor/chamada': '/professor/chamada-professor.html',
    '/professor/aula': '/professor/detalhes-aula.html',
    '/professor/historico': '/professor/historico-professor.html',
    '/gestor': '/gestor/tela_inicial_gestor.html',
    '/gestor/inicio': '/gestor/tela_inicial_gestor.html',
    '/qr/autorizar-pc': '/qr/autorizar.html',
}

# Arquivo antigo -> URL que deve aparecer no navegador.
ROTAS_PREFERIDAS = {
    '/index.html': '/',
    '/login/area-login-aluno.html': '/login/aluno',
    '/login/area-login-professor.html': '/login/professor',
    '/login/area-login-gestor.html': '/login/gestor',
    '/login/recuperar-senha.html': '/login/recuperar-senha',
    '/login/suporte.html': '/ajuda',
    '/aluno/tela-inicial-aluno.html': '/aluno',
    '/professor/tela-inicial-professor.html': '/professor',
    '/professor/chamada-professor.html': '/professor/chamada',
    '/professor/detalhes-aula.html': '/professor/aula',
    '/professor/historico-professor.html': '/professor/historico',
    '/gestor/tela_inicial_gestor.html': '/gestor',
    '/qr/autorizar.html': '/qr/autorizar-pc',
}

def ip_da_rede():
    # Prioriza Wi-Fi ativo no Windows, evitando Ethernet, WSL e adaptadores virtuais.
    if sys.platform == 'win32':
        try:
            saida = subprocess.run(['ipconfig'], capture_output=True, timeout=5, check=True).stdout
            texto = saida.decode('cp850', errors='replace')
            for secao in re.split(r'\r?\n\s*\r?\n', texto):
                linhas = secao.strip().splitlines()
                if not linhas or not re.search(r'Wi[- ]?Fi|wireless lan|rede sem fio', linhas[0], re.I):
                    continue
                ips = re.findall(r'IPv4[^\r\n:]*:\s*(\d{1,3}(?:\.\d{1,3}){3})', secao, re.I)
                for ip in ips:
                    if not (ip.startswith('127.') or ip.startswith('169.254.')):
                        return ip
        except (OSError, subprocess.SubprocessError):
            pass
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(('1.1.1.1', 80))
            ip = s.getsockname()[0]
            if ip and not ip.startswith('127.'):
                return ip
    except OSError:
        pass
    try:
        for endereco in socket.gethostbyname_ex(socket.gethostname())[2]:
            if not endereco.startswith('127.'):
                return endereco
    except OSError:
        pass
    return '127.0.0.1'

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PASTA), **kwargs)

    def _redirecionar(self, destino):
        consulta = urlsplit(self.path).query
        if consulta:
            destino += '?' + consulta
        self.send_response(302)
        self.send_header('Location', destino)
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()

    def _documento_principal(self):
        # Navegacao normal do browser recebe Sec-Fetch-Dest=document.
        # Fetch/XHR de HTML interno nao e redirecionado, evitando quebrar SPA.
        return self.headers.get('Sec-Fetch-Dest', '').lower() == 'document'

    def do_GET(self):
        partes_url = urlsplit(self.path)
        caminho = unquote(partes_url.path)

        if caminho == '/core/network-config.js':
            endereco = f'http://{ip_da_rede()}:{self.server.server_port}/'
            dados = ('window.PrezenceNetwork = ' +
                     json.dumps({'url': endereco, 'automatico': True, 'fonte': 'servidor_python'}, ensure_ascii=False) +
                     ';\n').encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'application/javascript; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Content-Length', str(len(dados)))
            self.end_headers()
            self.wfile.write(dados)
            return

        if caminho == '/__prezence/network.json':
            endereco = f'http://{ip_da_rede()}:{self.server.server_port}/'
            dados = json.dumps({'url': endereco}, ensure_ascii=False).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Content-Length', str(len(dados)))
            self.end_headers()
            self.wfile.write(dados)
            return

        # Se o usuario abriu diretamente um nome antigo, limpa a barra de endereco.
        if caminho in ROTAS_PREFERIDAS and self._documento_principal():
            self._redirecionar(ROTAS_PREFERIDAS[caminho])
            return

        # Resolve a URL amigavel para o arquivo fisico sem expor o nome real.
        caminho_real = ROTAS_PUBLICAS.get(caminho, caminho)

        # Impede leitura pela LAN de arquivos internos/biometricos/configuracoes.
        segmentos = [parte for parte in caminho_real.split('/') if parte]
        raiz = segmentos[0] if segmentos else ''
        permitido = (raiz in {'core','assets','login','aluno','professor','gestor','biometria','qr'}
                      or caminho_real in {'/','/index.html','/style.css'})
        extensoes = {'.html','.css','.js','.png','.jpg','.jpeg','.webp','.svg','.ico','.woff','.woff2','.ttf'}
        if (not permitido or '\\' in caminho_real or
            any(parte.startswith('.') or parte in {'..', 'node_modules', 'dados_biometricos'} for parte in segmentos) or
            (caminho_real != '/' and Path(caminho_real).suffix.lower() not in extensoes)):
            self.send_error(403, 'Arquivo nao publicado no portal')
            return

        # Mantem query string, mas troca apenas o caminho usado para localizar o arquivo.
        consulta = partes_url.query
        self.path = caminho_real + (('?' + consulta) if consulta else '')
        return super().do_GET()

    def list_directory(self, path):
        self.send_error(403, 'Listagem de arquivos desabilitada')
        return None

if __name__ == '__main__':
    try:
        servidor = ThreadingHTTPServer(('0.0.0.0', PORTA), Handler)
    except OSError as erro:
        print(f'Nao foi possivel iniciar o portal na porta {PORTA}: {erro}', flush=True)
        print('Confira se o portal ja esta aberto em outra janela.', flush=True)
        raise SystemExit(1)

    ip = ip_da_rede()
    print('', flush=True)
    print('===== PREZENCE | PORTAL DE REDE =====', flush=True)
    print(f'Abra no COMPUTADOR: http://127.0.0.1:{PORTA}/', flush=True)
    print(f'Link para CELULAR: http://{ip}:{PORTA}/', flush=True)
    print(f'Login do aluno: http://{ip}:{PORTA}/login/aluno', flush=True)
    print('URLs amigaveis ativas; os arquivos HTML nao foram renomeados.', flush=True)
    print('O Spring Boot (porta 8080) deve ser iniciado separadamente.', flush=True)
    print('Ctrl+C encerra o portal normalmente.', flush=True)
    print('', flush=True)

    if os.environ.get('PREZENCE_NAO_ABRIR_NAVEGADOR') != '1':
        browser = threading.Timer(0.6, lambda: webbrowser.open(f'http://127.0.0.1:{PORTA}/'))
        browser.daemon = True
        browser.start()
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print('\nPortal encerrado pelo usuario (Ctrl+C).', flush=True)
    finally:
        servidor.server_close()
