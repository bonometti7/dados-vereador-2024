"""Números de vereador por município a partir dos dados abertos do TSE (2024).

Baixe os três arquivos em https://dadosabertos.tse.jus.br (Resultados 2024):
  votacao_candidato_munzona_2024.zip
  detalhe_votacao_munzona_2024.zip
e rode, a partir da raiz do repositório:

  python3 -I scripts/vereador_2024.py <pasta_com_os_zips>

Gera:
  dados/resumo.json          números nacionais e por faixa de eleitorado
  dados/capitais.json        as 26 capitais (Brasília não elege vereador)
  dados/uf/<UF>.json         municípios de cada estado
  dados/vereador-2024.csv    a base inteira

Regras:
- eleição 619 (ordinária, 06/10/2024) e cargo 13 (vereador);
- votos válidos = nominais válidos + legenda válidos, somados por zona;
- cadeiras = candidatos com situação ELEITO POR QP ou ELEITO POR MÉDIA na
  totalização mais recente;
- quociente eleitoral pelo Código Eleitoral, art. 106 (fração acima de
  meio arredonda para cima); barreira = 10% do quociente, para cima.
"""
import csv
import io
import json
import re
import statistics
import sys
import zipfile
from collections import defaultdict
from pathlib import Path

ELEICAO = "619"
CARGO = "13"
ELEITO = {"ELEITO POR QP", "ELEITO POR MÉDIA"}
RAIZ = Path(__file__).resolve().parents[1]
CAPITAIS = {
    "AC": "RIO BRANCO", "AL": "MACEIÓ", "AP": "MACAPÁ", "AM": "MANAUS", "BA": "SALVADOR",
    "CE": "FORTALEZA", "ES": "VITÓRIA", "GO": "GOIÂNIA", "MA": "SÃO LUÍS", "MT": "CUIABÁ",
    "MS": "CAMPO GRANDE", "MG": "BELO HORIZONTE", "PA": "BELÉM", "PB": "JOÃO PESSOA",
    "PR": "CURITIBA", "PE": "RECIFE", "PI": "TERESINA", "RJ": "RIO DE JANEIRO", "RN": "NATAL",
    "RS": "PORTO ALEGRE", "RO": "PORTO VELHO", "RR": "BOA VISTA", "SC": "FLORIANÓPOLIS",
    "SP": "SÃO PAULO", "SE": "ARACAJU", "TO": "PALMAS",
}
MINUSCULAS = {"de", "da", "do", "das", "dos", "e"}
CAMPOS = [
    "municipio", "eleitorado", "comparecimentoPct", "votosValidos", "cadeiras", "quociente",
    "barreira", "menorVotacaoEleito", "maiorVotacaoNaoEleito", "candidatos",
]


def nome_proprio(nome: str) -> str:
    # O TSE escreve "D OESTE" sem apóstrofo.
    palavras = re.sub(r"\bD (?=\w)", "D'", nome).lower().split()
    saida = []
    for i, p in enumerate(palavras):
        if i > 0 and p in MINUSCULAS:
            saida.append(p)
        elif p.startswith("d'") and i > 0:
            saida.append("d'" + p[2:].capitalize())
        else:
            saida.append("-".join(parte.capitalize() for parte in p.split("-")))
    return " ".join(saida)


def linhas(origem: Path, zip_nome: str, csv_nome: str):
    with zipfile.ZipFile(origem / zip_nome) as z, z.open(csv_nome) as bruto:
        for linha in csv.DictReader(io.TextIOWrapper(bruto, encoding="latin-1"), delimiter=";"):
            if linha["CD_ELEICAO"] == ELEICAO and linha["CD_CARGO"] == CARGO:
                yield linha


def quociente(validos: int, cadeiras: int) -> int:
    inteiro, resto = divmod(validos, cadeiras)
    return inteiro + 1 if resto * 2 > cadeiras else inteiro


def main(origem: Path) -> None:
    mun = defaultdict(lambda: {"aptos": 0, "comparecimento": 0, "validos": 0})
    nomes: dict[str, tuple[str, str]] = {}
    geracao = ""
    for l in linhas(origem, "detalhe_votacao_munzona_2024.zip", "detalhe_votacao_munzona_2024_BRASIL.csv"):
        m = mun[l["SG_UE"]]
        m["aptos"] += int(l["QT_APTOS"])
        m["comparecimento"] += int(l["QT_COMPARECIMENTO"])
        m["validos"] += int(l["QT_TOTAL_VOTOS_VALIDOS"])
        nomes[l["SG_UE"]] = (l["SG_UF"], l["NM_UE"])
        geracao = l["DT_GERACAO"]

    votos: dict[str, int] = defaultdict(int)
    situacao: dict[str, str] = {}
    cand_mun: dict[str, str] = {}
    for l in linhas(origem, "votacao_candidato_munzona_2024.zip", "votacao_candidato_munzona_2024_BRASIL.csv"):
        sq = l["SQ_CANDIDATO"]
        votos[sq] += int(l["QT_VOTOS_NOMINAIS_VALIDOS"])
        situacao[sq] = l["DS_SIT_TOT_TURNO"]
        cand_mun[sq] = l["SG_UE"]

    por_mun = defaultdict(lambda: {"eleitos": [], "nao": []})
    for sq, ue in cand_mun.items():
        por_mun[ue]["eleitos" if situacao[sq] in ELEITO else "nao"].append(votos[sq])

    registros = []
    for ue, m in mun.items():
        c = por_mun.get(ue)
        # Sem eleitos na totalização: eleição anulada, pendente ou sub judice.
        if not c or not c["eleitos"] or m["validos"] < len(c["eleitos"]):
            continue
        cadeiras = len(c["eleitos"])
        qe = quociente(m["validos"], cadeiras)
        uf, nome = nomes[ue]
        registros.append({
            "uf": uf,
            "capital": CAPITAIS.get(uf) == nome,
            "municipio": nome_proprio(nome),
            "eleitorado": m["aptos"],
            "comparecimentoPct": round(m["comparecimento"] / m["aptos"] * 100, 1),
            "votosValidos": m["validos"],
            "cadeiras": cadeiras,
            "quociente": qe,
            "barreira": -(-qe // 10),
            "menorVotacaoEleito": min(c["eleitos"]),
            "maiorVotacaoNaoEleito": max(c["nao"], default=0),
            "candidatos": cadeiras + len(c["nao"]),
        })
    registros.sort(key=lambda r: (r["uf"], r["municipio"]))

    faixas = [(10_000, "Até 10 mil eleitores"), (50_000, "De 10 mil a 50 mil"), (200_000, "De 50 mil a 200 mil"),
              (1_000_000, "De 200 mil a 1 milhão"), (10**12, "Mais de 1 milhão")]
    grupos = defaultdict(list)
    for r in registros:
        grupos[next(rot for lim, rot in faixas if r["eleitorado"] <= lim)].append(r)

    med = lambda lista, campo: round(statistics.median(x[campo] for x in lista))
    virou = lambda lista: round(sum(1 for r in lista if r["maiorVotacaoNaoEleito"] > r["menorVotacaoEleito"]) / len(lista) * 100, 1)

    resumo = {
        "fonte": "TSE, Portal de Dados Abertos: detalhe_votacao_munzona_2024 e votacao_candidato_munzona_2024",
        "geradoPeloTse": geracao,
        "municipios": len(registros),
        "candidatos": sum(r["candidatos"] for r in registros),
        "eleitos": sum(r["cadeiras"] for r in registros),
        "percentualCamarasComVirada": virou(registros),
        "medianaMenorVotacaoEleito": med(registros, "menorVotacaoEleito"),
        "faixas": [
            {"faixa": rot, "municipios": len(grupos[rot]), "medianaQuociente": med(grupos[rot], "quociente"),
             "medianaMenorVotacaoEleito": med(grupos[rot], "menorVotacaoEleito"),
             "percentualCamarasComVirada": virou(grupos[rot])}
            for _, rot in faixas
        ],
    }

    dados = RAIZ / "dados"
    publico = RAIZ / "dados" / "uf"
    dados.mkdir(parents=True, exist_ok=True)
    publico.mkdir(parents=True, exist_ok=True)

    (dados / "resumo.json").write_text(json.dumps(resumo, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    capitais = sorted((r for r in registros if r["capital"]), key=lambda r: -r["eleitorado"])
    (dados / "capitais.json").write_text(
        json.dumps([{"uf": r["uf"], **{k: r[k] for k in CAMPOS}} for r in capitais], ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8")

    por_uf = defaultdict(list)
    for r in registros:
        por_uf[r["uf"]].append([r[k] for k in CAMPOS])
    for uf, lista in por_uf.items():
        (publico / f"{uf}.json").write_text(
            json.dumps({"campos": CAMPOS, "municipios": lista}, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8")

    with open(RAIZ / "dados" / "vereador-2024.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["uf", *CAMPOS])
        for r in registros:
            w.writerow([r["uf"], *(r[k] for k in CAMPOS)])

    print(json.dumps(resumo, ensure_ascii=False, indent=2))
    print(f"{len(por_uf)} estados, {len(capitais)} capitais")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
