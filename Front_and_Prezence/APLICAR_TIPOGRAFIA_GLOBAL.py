from pathlib import Path
import os

ROOT = Path(__file__).resolve().parent
CSS = ROOT / "core" / "typography-global.css"

if not CSS.exists():
    raise SystemExit("ERRO: core/typography-global.css nao encontrado.")

alterados = []

for html in ROOT.rglob("*.html"):
    texto = html.read_text(encoding="utf-8", errors="ignore")

    if "typography-global.css" in texto:
        # Corrige também instalações antigas.
        novo = texto.replace('typography-global.css">\\n', 'typography-global.css">\n')
        novo = novo.replace("typography-global.css'>\\n", "typography-global.css'>\n")
        if novo != texto:
            html.write_text(novo, encoding="utf-8")
        continue

    lower = texto.lower()
    pos = lower.rfind("</head>")
    if pos < 0:
        continue

    caminho = os.path.relpath(CSS, html.parent).replace("\\", "/")
    tag = f'  <link rel="stylesheet" href="{caminho}">\n'

    novo = texto[:pos] + tag + texto[pos:]
    html.write_text(novo, encoding="utf-8")
    alterados.append(html)

print()
print("=== PREZENCE - TIPOGRAFIA GLOBAL ===")
print(f"Paginas atualizadas: {len(alterados)}")
print("Concluido.")
