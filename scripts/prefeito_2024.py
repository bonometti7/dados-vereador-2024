"""Números de prefeito por município a partir dos dados abertos do TSE (2024).

Baixe em https://dadosabertos.tse.jus.br e deixe numa mesma pasta:
  votacao_candidato_munzona_2024.zip   (Resultados 2024, todos os cargos)
  detalhe_votacao_munzona_2024.zip     (Resultados 2024)
  consulta_cand_2024.zip               (Candidatos 2024)
  consulta_cand_2020.zip               (Candidatos 2020, para apurar reeleição)

O zip de prestação de contas (1,3 GB) não é baixado: o script lê só os dois CSV
necessários direto do servidor do TSE, por requisições Range (mesma técnica de
gastos_vereador_2024.py), e guarda um resumo por candidato em
<pasta>/contas_prefeito_2024.json para não repetir a leitura.

  python3 -I scripts/prefeito_2024.py <pasta_com_os_zips>
  python3 -I scripts/prefeito_2024.py <pasta_com_os_zips> --so-contas   (só gera o cache de contas)

Gera (campos descritos em DICIONARIO.md, seção "Prefeito 2024"):
  dados/prefeito/uf/<UF>.json
  dados/prefeito-2024.csv
  dados/prefeito/resumo.json
  dados/prefeito/capitais.json

Regras:
- cargo 11 (prefeito), eleição ordinária de 2024: código 619 no 1º turno e 620 no 2º.
  As eleições suplementares (outros códigos) ficam de fora;
- votos somados por zona, por candidato (SQ_CANDIDATO) e município (SG_UE);
- turno decisivo = 2º turno se o município teve 2º turno, senão o 1º;
- eleito = DS_SIT_TOT_TURNO "ELEITO" no turno decisivo, na totalização mais recente.
  Município sem eleito (eleição anulada, pendente ou sub judice) é descartado e contado;
- votos válidos do turno (base dos percentuais) = soma de QT_VOTOS_NOMINAIS_VALIDOS de
  todos os candidatos a prefeito naquele turno e município. Em eleição majoritária não
  há voto de legenda, então isto é o que o TSE chama de votos válidos; votos de
  candidatos com registro indeferido ou sub judice já chegam zerados nesse campo;
- candidatos = candidatos com voto nominal válido maior que zero no 1º turno;
- eleitorado e comparecimento vêm do detalhe_votacao_munzona do 1º turno;
- reeleito = o eleito de 2024 foi eleito prefeito do mesmo município na eleição
  ordinária de 2020 (cruzamento pelo título de eleitor, feito só em memória; o CPF
  vem oculto no arquivo de 2024). O consulta_cand_2024 publicado não traz a coluna
  ST_REELEICAO, por isso o cruzamento com 2020. Não pega quem assumiu o cargo sem ter
  sido eleito titular em 2020 (vice que assumiu, eleito em suplementar);
- gasto = soma de VR_DESPESA_CONTRATADA da prestação de contas "Final" (mesma definição
  de gastos_vereador_2024.py); null se o candidato não tem prestação de contas;
- custoPorVotoEleito = gastoEleito ÷ votos do eleito no 1º turno;
- pctReceitaFefcEleito = receitas com fonte FUNDO ESPECIAL ÷ receitas totais do eleito.
Nenhum nome de candidato, CPF ou fornecedor é gravado.
"""
import csv
import io
import json
import statistics
import sys
import zipfile
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from vereador_2024 import CAPITAIS, nome_proprio  # noqa: E402
from gastos_vereador_2024 import URL_CONTAS, ArquivoRemoto, valor  # noqa: E402

CARGO = "11"
PRIMEIRO, SEGUNDO = "619", "620"
RAIZ = Path(__file__).resolve().parents[1]
# Mesmas faixas de vereador_2024.py e de gastos_vereador_2024.py.
FAIXAS = [(10_000, "Até 10 mil eleitores"), (50_000, "De 10 mil a 50 mil"), (200_000, "De 50 mil a 200 mil"),
          (1_000_000, "De 200 mil a 1 milhão"), (float("inf"), "Mais de 1 milhão")]
CAMPOS = [
    "municipio", "eleitorado", "comparecimentoPct", "candidatos", "turnos", "partidoEleito",
    "votosEleito", "pctEleito", "votosSegundo", "margemPct", "margemVotos", "reeleito",
    "gastoEleito", "gastoSegundo", "custoPorVotoEleito", "pctReceitaFefcEleito",
]


def ler(pasta: Path, zip_nome: str, csv_nome: str):
    with zipfile.ZipFile(pasta / zip_nome) as z, z.open(csv_nome) as bruto:
        yield from csv.DictReader(io.TextIOWrapper(bruto, encoding="latin-1"), delimiter=";")


def contas(pasta: Path) -> dict:
    """Despesas contratadas e receitas (total e FEFC) por candidato a prefeito, com cache."""
    cache = pasta / "contas_prefeito_2024.json"
    if cache.exists():
        return json.loads(cache.read_text(encoding="utf-8"))
    z = zipfile.ZipFile(io.BufferedReader(ArquivoRemoto(URL_CONTAS), buffer_size=8 * 1024 * 1024))

    def linhas(nome):
        with z.open(nome) as bruto:
            for l in csv.DictReader(io.TextIOWrapper(bruto, encoding="latin-1"), delimiter=";"):
                # A prestação final do candidato que foi ao 2º turno cobre os dois turnos.
                if l["CD_CARGO"] == CARGO and l["CD_ELEICAO"] in (PRIMEIRO, SEGUNDO) \
                        and l["TP_PRESTACAO_CONTAS"].upper() == "FINAL":
                    yield l

    gasto, total, fefc = defaultdict(float), defaultdict(float), defaultdict(float)
    for l in linhas("despesas_contratadas_candidatos_2024_BRASIL.csv"):
        gasto[l["SQ_CANDIDATO"]] += valor(l["VR_DESPESA_CONTRATADA"])
    print(f"despesas: {len(gasto)} candidatos", flush=True)
    for l in linhas("receitas_candidatos_2024_BRASIL.csv"):
        v = valor(l["VR_RECEITA"])
        total[l["SQ_CANDIDATO"]] += v
        if "ESPECIAL" in l["DS_FONTE_RECEITA"].upper():
            fefc[l["SQ_CANDIDATO"]] += v
    print(f"receitas: {len(total)} candidatos", flush=True)
    dados = {sq: {"gasto": round(gasto.get(sq, 0.0), 2), "receita": round(total.get(sq, 0.0), 2),
                  "fefc": round(fefc.get(sq, 0.0), 2)} for sq in set(gasto) | set(total)}
    cache.write_text(json.dumps(dados), encoding="utf-8")
    return dados


def chave_pessoa(l) -> str | None:
    """Título de eleitor, só para cruzar 2020 e 2024 em memória (o CPF de 2024 vem oculto)."""
    v = l.get("NR_TITULO_ELEITORAL_CANDIDATO", "").strip().lstrip("0")
    return v if v and not v.startswith("-") else None


def reeleicao(pasta: Path) -> tuple[set, dict]:
    """Eleitos prefeito na ordinária de 2020 (município, pessoa) e pessoa de cada SQ de 2024."""
    eleitos_2020 = set()
    for l in ler(pasta, "consulta_cand_2020.zip", "consulta_cand_2020_BRASIL.csv"):
        if l["CD_CARGO"] == CARGO and l["CD_TIPO_ELEICAO"] == "2" and l["DS_SIT_TOT_TURNO"] == "ELEITO":
            if (p := chave_pessoa(l)):
                eleitos_2020.add((l["SG_UE"], p))
    pessoa_2024 = {}
    for l in ler(pasta, "consulta_cand_2024.zip", "consulta_cand_2024_BRASIL.csv"):
        if l["CD_CARGO"] == CARGO and l["CD_ELEICAO"] in (PRIMEIRO, SEGUNDO):
            pessoa_2024[l["SQ_CANDIDATO"]] = chave_pessoa(l)
    return eleitos_2020, pessoa_2024


def pct(parte, todo, casas=2):
    return round(100 * parte / todo, casas) if todo else None


def main(pasta: Path) -> None:
    # 1. Votos por candidato, município e turno (somando as zonas).
    votos = {PRIMEIRO: defaultdict(lambda: defaultdict(int)), SEGUNDO: defaultdict(lambda: defaultdict(int))}
    situacao = {PRIMEIRO: {}, SEGUNDO: {}}
    partido, nomes = {}, {}
    geracao = ""
    for l in ler(pasta, "votacao_candidato_munzona_2024.zip", "votacao_candidato_munzona_2024_BRASIL.csv"):
        el = l["CD_ELEICAO"]
        if l["CD_CARGO"] != CARGO or el not in votos:
            continue
        ue, sq = l["SG_UE"], l["SQ_CANDIDATO"]
        votos[el][ue][sq] += int(l["QT_VOTOS_NOMINAIS_VALIDOS"])
        situacao[el][sq] = l["DS_SIT_TOT_TURNO"]
        partido[sq] = l["SG_PARTIDO"]
        nomes[ue] = (l["SG_UF"], l["NM_UE"])
        geracao = l["DT_GERACAO"]

    # 2. Eleitorado e comparecimento do 1º turno.
    aptos, comparec = defaultdict(int), defaultdict(int)
    for l in ler(pasta, "detalhe_votacao_munzona_2024.zip", "detalhe_votacao_munzona_2024_BRASIL.csv"):
        if l["CD_CARGO"] == CARGO and l["CD_ELEICAO"] == PRIMEIRO:
            aptos[l["SG_UE"]] += int(l["QT_APTOS"])
            comparec[l["SG_UE"]] += int(l["QT_COMPARECIMENTO"])

    eleitos_2020, pessoa_2024 = reeleicao(pasta)
    cont = contas(pasta)

    def gasto_de(sq):
        return cont[sq]["gasto"] if sq in cont else None

    registros, descartados = [], []
    # O arquivo do TSE pode não trazer o 1º turno de algum município (em 29/11/2026 falta o
    # de Aracaju); nesse caso candidatos e custoPorVotoEleito ficam null.
    for ue in sorted(set(votos[PRIMEIRO]) | set(votos[SEGUNDO])):
        cands1 = votos[PRIMEIRO].get(ue, {})
        turno = SEGUNDO if ue in votos[SEGUNDO] else PRIMEIRO
        cands = votos[turno][ue]
        eleitos = [sq for sq in cands if situacao[turno].get(sq) == "ELEITO"]
        uf, nome = nomes[ue]
        if len(eleitos) != 1:
            descartados.append(f"{uf} {nome}")
            continue
        eleito = eleitos[0]
        ordem = sorted(cands.items(), key=lambda kv: -kv[1])
        validos = sum(cands.values())
        segundo = next(((sq, v) for sq, v in ordem if sq != eleito and v > 0), None)
        pessoa = pessoa_2024.get(eleito)
        gasto_e = gasto_de(eleito)
        rec = cont.get(eleito, {}).get("receita")
        registros.append({
            "uf": uf,
            "capital": CAPITAIS.get(uf) == nome,
            "municipio": nome_proprio(nome),
            "eleitorado": aptos[ue],
            "comparecimentoPct": pct(comparec[ue], aptos[ue], 1),
            "candidatos": sum(1 for v in cands1.values() if v > 0) if cands1 else None,
            "turnos": 2 if turno == SEGUNDO else 1,
            "partidoEleito": partido[eleito],
            "votosEleito": cands[eleito],
            "pctEleito": pct(cands[eleito], validos),
            "votosSegundo": segundo[1] if segundo else None,
            "margemPct": round(pct(cands[eleito], validos) - pct(segundo[1], validos), 2) if segundo else None,
            "margemVotos": cands[eleito] - segundo[1] if segundo else None,
            "reeleito": None if pessoa is None else (ue, pessoa) in eleitos_2020,
            "gastoEleito": gasto_e,
            "gastoSegundo": gasto_de(segundo[0]) if segundo else None,
            "custoPorVotoEleito": round(gasto_e / cands1[eleito], 2) if gasto_e is not None and cands1.get(eleito) else None,
            "pctReceitaFefcEleito": pct(cont[eleito]["fefc"], rec, 1) if rec else None,
        })
    registros.sort(key=lambda r: (r["uf"], r["municipio"]))

    def faixa(r):
        return next(rot for lim, rot in FAIXAS if r["eleitorado"] <= lim)

    def mediana(lista, casas=2):
        return round(statistics.median(lista), casas) if lista else None

    def bloco(grupo):
        com_margem = [r for r in grupo if r["margemPct"] is not None]
        com_reel = [r for r in grupo if r["reeleito"] is not None]
        duelo = [r for r in grupo if r["gastoEleito"] is not None and r["gastoSegundo"] is not None]
        com_rec = [r for r in grupo if r["pctReceitaFefcEleito"] is not None]
        return {
            "municipios": len(grupo),
            "medianaPctEleito": mediana([r["pctEleito"] for r in grupo]),
            "medianaMargemPct": mediana([r["margemPct"] for r in com_margem]),
            # Candidato único conta como decidido por mais de 5 pontos (não há disputa).
            "pctDecididasPorMenosDe5Pontos": pct(sum(1 for r in com_margem if r["margemPct"] < 5), len(grupo), 1),
            "pctCandidatoUnico": pct(sum(1 for r in grupo if r["votosSegundo"] is None), len(grupo), 1),
            "pctReeleitos": pct(sum(1 for r in com_reel if r["reeleito"]), len(com_reel), 1),
            "medianaGastoEleito": mediana([r["gastoEleito"] for r in grupo if r["gastoEleito"] is not None]),
            "medianaCustoPorVotoEleito": mediana([r["custoPorVotoEleito"] for r in grupo
                                                  if r["custoPorVotoEleito"] is not None]),
            "pctEleitoGastouMaisQueSegundo": pct(sum(1 for r in duelo if r["gastoEleito"] > r["gastoSegundo"]),
                                                 len(duelo), 1),
            # Média simples, por município, da fatia do FEFC na receita do eleito.
            "pctReceitaFefcEleitos": round(statistics.mean(r["pctReceitaFefcEleito"] for r in com_rec), 1)
            if com_rec else None,
            "cidadesComSegundoTurno": sum(1 for r in grupo if r["turnos"] == 2),
        }

    resumo = {
        "fonte": "TSE, Portal de Dados Abertos: votacao_candidato_munzona_2024, detalhe_votacao_munzona_2024, "
                 "consulta_cand_2024, consulta_cand_2020 e prestacao_de_contas_eleitorais_candidatos_2024",
        "geradoPeloTse": geracao,
        "municipios": len(registros),
        "candidatos": sum(r["candidatos"] or 0 for r in registros),
        "municipiosSemPrimeiroTurnoNoArquivo": [f"{r['uf']} {r['municipio']}" for r in registros if r["candidatos"] is None],
        "municipiosSemEleitoNaTotalizacao": len(descartados),
        "brasil": bloco(registros),
        "faixas": [{"faixa": rot, **bloco([r for r in registros if faixa(r) == rot])} for _, rot in FAIXAS],
    }

    dados = RAIZ / "dados" / "prefeito"
    publico = RAIZ / "dados" / "prefeito" / "uf"
    dados.mkdir(parents=True, exist_ok=True)
    publico.mkdir(parents=True, exist_ok=True)
    (dados / "resumo.json").write_text(json.dumps(resumo, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    capitais = sorted((r for r in registros if r["capital"]), key=lambda r: -r["eleitorado"])
    (dados / "capitais.json").write_text(
        json.dumps([{"uf": r["uf"], **{k: r[k] for k in CAMPOS}} for r in capitais], ensure_ascii=False, indent=1)
        + "\n", encoding="utf-8")
    por_uf = defaultdict(list)
    for r in registros:
        por_uf[r["uf"]].append([r[k] for k in CAMPOS])
    for uf, lista in por_uf.items():
        (publico / f"{uf}.json").write_text(
            json.dumps({"campos": CAMPOS, "municipios": lista}, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8")
    with open(RAIZ / "dados" / "prefeito-2024.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["uf", *CAMPOS])
        for r in registros:
            w.writerow([r["uf"], *("" if r[k] is None else str(r[k]).lower() if isinstance(r[k], bool) else r[k]
                                   for k in CAMPOS)])

    print(json.dumps(resumo, ensure_ascii=False, indent=2))
    print(f"{len(por_uf)} estados, {len(capitais)} capitais; descartados: {descartados}")


if __name__ == "__main__":
    origem = Path(sys.argv[1])
    if sys.argv[2:] == ["--so-contas"]:
        contas(origem)
    else:
        main(origem)
