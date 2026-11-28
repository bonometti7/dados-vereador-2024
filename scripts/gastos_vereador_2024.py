"""Gastos e receitas de campanha de vereador em 2024, por município, a partir do TSE.

Fontes (Portal de Dados Abertos do TSE):
  prestacao_de_contas_eleitorais_candidatos_2024.zip  (receitas e despesas contratadas)
  votacao_candidato_munzona_2024.zip                  (votos e situação de cada candidato)

O zip de contas tem 1,3 GB; o script lê só os dois CSV necessários direto do servidor
do TSE, por requisições Range, sem gravar o arquivo em disco.

  python3 -I scripts/gastos_vereador_2024.py <pasta_com_votacao_candidato_munzona_2024.zip>
  python3 -I scripts/gastos_vereador_2024.py --mesclar   (só junta o CSV já gerado aos JSON)

Rode depois de vereador_2024.py, que recria os JSON por estado sem os campos de gasto.

Gera:
  dados/gastos-resumo.json        números nacionais e por faixa de eleitorado
  dados/vereador-2024-gastos.csv  uma linha por município (só agregados)
  e acrescenta os campos de gasto em dados/uf/<UF>.json e em dados/capitais.json

Regras:
- eleição 619, cargo 13 (vereador), prestação de contas "Final";
- gasto do candidato = soma de VR_DESPESA_CONTRATADA (inclui despesas pagas com recurso
  estimável, como doação de serviço ou cessão de bem);
- receita por fonte: FUNDO ESPECIAL (FEFC), FUNDO PARTIDARIO e OUTROS RECURSOS; dentro de
  outros, "Recursos próprios" e "Recursos de pessoas físicas" pela origem;
- só candidatos com prestação de contas entram nas medianas de gasto;
- custo por voto = gasto ÷ votos nominais válidos, só para quem teve voto.
Nenhum dado individual (nome, CPF, fornecedor) é gravado.
"""
import csv
import io
import json
import ssl
import statistics
import sys
import urllib.request
import zipfile
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from vereador_2024 import nome_proprio  # noqa: E402

URL_CONTAS = "https://cdn.tse.jus.br/estatistica/sead/odsele/prestacao_contas/prestacao_de_contas_eleitorais_candidatos_2024.zip"
ELEICAO, CARGO = "619", "13"
ELEITO = {"ELEITO POR QP", "ELEITO POR MÉDIA"}
RAIZ = Path(__file__).resolve().parents[1]
FAIXAS = [(10_000, "Até 10 mil eleitores"), (50_000, "De 10 mil a 50 mil"), (200_000, "De 50 mil a 200 mil"),
          (1_000_000, "De 200 mil a 1 milhão"), (float("inf"), "Mais de 1 milhão")]
CONTEXTO = ssl.create_default_context(cafile="/etc/ssl/cert.pem")


class ArquivoRemoto(io.RawIOBase):
    """Arquivo HTTP com seek, lido em blocos por Range."""

    def __init__(self, url, bloco=8 * 1024 * 1024):
        self.url, self.pos, self.bloco = url, 0, bloco
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=60, context=CONTEXTO) as r:
            self.tamanho = int(r.headers["Content-Length"])
        self.cache_ini, self.cache = -1, b""

    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.tamanho + off
        return self.pos

    def read(self, n=-1):
        if n is None or n < 0:
            n = self.tamanho - self.pos
        fim = min(self.pos + n, self.tamanho)
        if self.pos >= fim:
            return b""
        if not (self.cache_ini <= self.pos and fim <= self.cache_ini + len(self.cache)):
            ate = min(max(fim, self.pos + self.bloco), self.tamanho) - 1
            req = urllib.request.Request(self.url, headers={"Range": f"bytes={self.pos}-{ate}"})
            for tentativa in range(6):
                try:
                    with urllib.request.urlopen(req, timeout=180, context=CONTEXTO) as r:
                        self.cache = r.read()
                    break
                except Exception:
                    if tentativa == 5:
                        raise
            self.cache_ini = self.pos
        a = self.pos - self.cache_ini
        dados = self.cache[a:a + fim - self.pos]
        self.pos += len(dados)
        return dados

    def readinto(self, b):
        d = self.read(len(b))
        b[:len(d)] = d
        return len(d)


def valor(texto: str) -> float:
    return float(texto.replace(".", "").replace(",", ".")) if texto not in ("", "#NULO", "#NULO#") else 0.0


def linhas_csv(z, nome):
    with z.open(nome) as bruto:
        for l in csv.DictReader(io.TextIOWrapper(bruto, encoding="latin-1"), delimiter=";"):
            if l["CD_ELEICAO"] == ELEICAO and l["CD_CARGO"] == CARGO and l["TP_PRESTACAO_CONTAS"].upper() == "FINAL":
                yield l


def mediana(lista):
    return round(statistics.median(lista), 2) if lista else None


def main(pasta_votos: Path) -> None:
    # 1. Votos e situação de cada candidato.
    votos, situacao, ue_de, nomes = defaultdict(int), {}, {}, {}
    with zipfile.ZipFile(pasta_votos / "votacao_candidato_munzona_2024.zip") as z, \
            z.open("votacao_candidato_munzona_2024_BRASIL.csv") as bruto:
        for l in csv.DictReader(io.TextIOWrapper(bruto, encoding="latin-1"), delimiter=";"):
            if l["CD_ELEICAO"] != ELEICAO or l["CD_CARGO"] != CARGO:
                continue
            sq = l["SQ_CANDIDATO"]
            votos[sq] += int(l["QT_VOTOS_NOMINAIS_VALIDOS"])
            situacao[sq] = l["DS_SIT_TOT_TURNO"]
            ue_de[sq] = l["SG_UE"]
            nomes[l["SG_UE"]] = (l["SG_UF"], nome_proprio(l["NM_UE"]))
    print(f"candidatos com voto: {len(votos)}", flush=True)

    # 2. Contas, lidas direto do TSE.
    z = zipfile.ZipFile(io.BufferedReader(ArquivoRemoto(URL_CONTAS), buffer_size=8 * 1024 * 1024))
    gasto = defaultdict(float)
    for i, l in enumerate(linhas_csv(z, "despesas_contratadas_candidatos_2024_BRASIL.csv")):
        gasto[l["SQ_CANDIDATO"]] += valor(l["VR_DESPESA_CONTRATADA"])
        if i % 2_000_000 == 0:
            print(f"despesas: {i} linhas", flush=True)
    receita = defaultdict(lambda: defaultdict(float))
    for i, l in enumerate(linhas_csv(z, "receitas_candidatos_2024_BRASIL.csv")):
        r = receita[l["SQ_CANDIDATO"]]
        v = valor(l["VR_RECEITA"])
        fonte = l["DS_FONTE_RECEITA"].upper()
        origem = l["DS_ORIGEM_RECEITA"].lower()
        r["total"] += v
        r["fefc"] += v if "ESPECIAL" in fonte else 0
        r["fundoPartidario"] += v if "PARTID" in fonte else 0
        r["proprios"] += v if "próprios" in origem or "proprios" in origem else 0
        r["pessoasFisicas"] += v if "pessoas físicas" in origem or "pessoas fisicas" in origem else 0
        r["estimavel"] += v if l["DS_NATUREZA_RECEITA"].upper().startswith("ESTIM") else 0
        if i % 2_000_000 == 0:
            print(f"receitas: {i} linhas", flush=True)

    # 3. Junta por candidato. Quem prestou contas tem gasto ou receita registrados.
    com_contas = set(gasto) | set(receita)
    por_ue = defaultdict(list)
    for sq, ue in ue_de.items():
        por_ue[ue].append({
            "eleito": situacao[sq] in ELEITO,
            "votos": votos[sq],
            "contas": sq in com_contas,
            "gasto": round(gasto.get(sq, 0.0), 2),
            **{k: round(v, 2) for k, v in receita.get(sq, {}).items()},
        })

    eleitorado = {}
    with zipfile.ZipFile(pasta_votos / "detalhe_votacao_munzona_2024.zip") as zd, \
            zd.open("detalhe_votacao_munzona_2024_BRASIL.csv") as bruto:
        for l in csv.DictReader(io.TextIOWrapper(bruto, encoding="latin-1"), delimiter=";"):
            if l["CD_ELEICAO"] == ELEICAO and l["CD_CARGO"] == CARGO:
                eleitorado[l["SG_UE"]] = eleitorado.get(l["SG_UE"], 0) + int(l["QT_APTOS"])

    linhas, todos = [], []
    for ue, cands in por_ue.items():
        if not any(c["eleito"] for c in cands):
            continue
        uf, nome = nomes[ue]
        faixa = next(rot for lim, rot in FAIXAS if eleitorado.get(ue, 0) <= lim)
        prest = [c for c in cands if c["contas"]]
        eleitos = [c for c in prest if c["eleito"]]
        nao = [c for c in prest if not c["eleito"]]
        # Quartil de gasto dentro do município (1 = quem menos gastou).
        ordem = sorted(prest, key=lambda c: c["gasto"])
        for i, c in enumerate(ordem):
            c["quartil"] = min(4, 1 + (4 * i) // max(1, len(ordem)))
            c["faixa"] = faixa
            todos.append(c)
        linhas.append({
            "uf": uf,
            "municipio": nome,
            "candidatos": len(cands),
            "candidatosComContas": len(prest),
            "medianaGastoEleito": mediana([c["gasto"] for c in eleitos]),
            "medianaGastoNaoEleito": mediana([c["gasto"] for c in nao]),
            "maiorGastoEleito": max((c["gasto"] for c in eleitos), default=None),
            "medianaCustoPorVotoEleito": mediana([c["gasto"] / c["votos"] for c in eleitos if c["votos"] > 0]),
            "gastoTotalVereador": round(sum(c["gasto"] for c in prest), 2),
            "pctReceitaFefcEleitos": round(100 * sum(c.get("fefc", 0) for c in eleitos) / s, 1)
            if (s := sum(c.get("total", 0) for c in eleitos)) else None,
        })

    def bloco(grupo):
        el = [c for c in grupo if c["eleito"]]
        ne = [c for c in grupo if not c["eleito"]]
        rec_el = sum(c.get("total", 0) for c in el)
        return {
            "candidatosComContas": len(grupo),
            "eleitos": len(el),
            "medianaGastoEleito": mediana([c["gasto"] for c in el]),
            "medianaGastoNaoEleito": mediana([c["gasto"] for c in ne]),
            "medianaCustoPorVotoEleito": mediana([c["gasto"] / c["votos"] for c in el if c["votos"] > 0]),
            "pctSemGasto": round(100 * sum(1 for c in grupo if c["gasto"] == 0) / len(grupo), 1) if grupo else None,
            "pctReceitaEleitos": {
                k: round(100 * sum(c.get(k, 0) for c in el) / rec_el, 1) if rec_el else None
                for k in ("fefc", "fundoPartidario", "proprios", "pessoasFisicas", "estimavel")
            },
            # Chance de se eleger por quartil de gasto dentro do próprio município.
            "pctEleitosPorQuartilDeGasto": {
                q: round(100 * sum(1 for c in grupo if c["quartil"] == q and c["eleito"])
                         / max(1, sum(1 for c in grupo if c["quartil"] == q)), 1)
                for q in (1, 2, 3, 4)
            },
        }

    resumo = {
        "fonte": "TSE, Portal de Dados Abertos: prestacao_de_contas_eleitorais_candidatos_2024 e votacao_candidato_munzona_2024",
        "regras": "Vereador, eleição 619, prestação de contas final; gasto = despesas contratadas; medianas só de quem prestou contas.",
        "brasil": bloco(todos),
        "faixas": [{"faixa": rot, **bloco([c for c in todos if c["faixa"] == rot])} for _, rot in FAIXAS],
        "municipios": len(linhas),
    }
    destino = RAIZ / "dados"
    destino.mkdir(parents=True, exist_ok=True)
    (destino / "gastos-resumo.json").write_text(json.dumps(resumo, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    linhas.sort(key=lambda r: (r["uf"], r["municipio"]))
    with open(RAIZ / "dados" / "vereador-2024-gastos.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(linhas[0].keys()))
        w.writeheader()
        w.writerows(linhas)
    print(json.dumps(resumo, ensure_ascii=False, indent=2))


CAMPOS_GASTO = ["medianaGastoEleito", "medianaGastoNaoEleito", "maiorGastoEleito",
                "medianaCustoPorVotoEleito", "pctReceitaFefcEleitos"]


def mesclar() -> None:
    """Acrescenta os campos de gasto aos JSON por estado e às capitais."""
    def num(v):
        return None if v in ("", None) else float(v)
    gastos = {}
    with open(RAIZ / "dados" / "vereador-2024-gastos.csv", encoding="utf-8") as f:
        for l in csv.DictReader(f):
            gastos[(l["uf"], l["municipio"])] = [num(l[c]) for c in CAMPOS_GASTO]
    pasta = RAIZ / "dados" / "uf"
    faltando = 0
    for arquivo in sorted(pasta.glob("*.json")):
        uf = arquivo.stem
        dados = json.loads(arquivo.read_text(encoding="utf-8"))
        base = [c for c in dados["campos"] if c not in CAMPOS_GASTO]
        idx = [dados["campos"].index(c) for c in base]
        linhas = []
        for linha in dados["municipios"]:
            nova = [linha[i] for i in idx]
            g = gastos.get((uf, nova[0]))
            faltando += g is None
            linhas.append(nova + (g or [None] * len(CAMPOS_GASTO)))
        arquivo.write_text(json.dumps({"campos": base + CAMPOS_GASTO, "municipios": linhas},
                                      ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    cap_arq = RAIZ / "dados" / "capitais.json"
    capitais = json.loads(cap_arq.read_text(encoding="utf-8"))
    for c in capitais:
        c.update(dict(zip(CAMPOS_GASTO, gastos.get((c["uf"], c["municipio"]), [None] * len(CAMPOS_GASTO)))))
    cap_arq.write_text(json.dumps(capitais, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"gastos mesclados; municípios sem gasto: {faltando}")


if __name__ == "__main__":
    if sys.argv[1:] == ["--mesclar"]:
        mesclar()
    else:
        main(Path(sys.argv[1]))
        mesclar()
