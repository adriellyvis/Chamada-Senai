from pathlib import Path

ROOT = Path(__file__).resolve().parent

corrigidos = []

for html in ROOT.rglob("*.html"):
    texto = html.read_text(encoding="utf-8", errors="ignore")
    original = texto

    # Corrige o texto literal \n deixado pelo instalador anterior.
    texto = texto.replace('typography-global.css">\\n', 'typography-global.css">\n')
    texto = texto.replace("typography-global.css'>\\n", "typography-global.css'>\n")

    # Também remove qualquer \n literal isolado imediatamente após <body>.
    texto = texto.replace("<body>\\n", "<body>\n")
    texto = texto.replace("<body class=\"", "<body class=\"")  # preserva classes existentes

    if texto != original:
        html.write_text(texto, encoding="utf-8")
        corrigidos.append(html)

print()
print("=== PREZENCE - CORRECAO DO \\n VISIVEL ===")
print(f"Paginas corrigidas: {len(corrigidos)}")
for arq in corrigidos:
    print(" OK:", arq.relative_to(ROOT))
print()
print("Concluido. Agora use Ctrl + F5 no navegador.")
