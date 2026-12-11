# Ponta de Pedras e Praia do Aramanaí · ECO-2624 e ECO-2625

Levantamento de 11/12/2026. As duas fichas se referem à região `santarem-belterra`.
Cada geometria termina em um entroncamento da comunidade. O desenho não entra na
areia nem identifica vaga, ponto regulamentado de desembarque ou acesso privativo.
Em 11/12/2026, o owner aceitou as duas referências viárias e autorizou as capas
locais com crédito **Acervo ECOnexão** e licença `PROPRIETARY`. O aceite abrange
as chegadas representadas nas nove linhas. Não certifica parada regulamentada,
vistoria de campo ou verificação oficial. O owner também autorizou o recorte
de Pindobal em staging, conforme [ADR 0018](../adr/0018-tapajos-trechos-e-reuso-staging.md).
A entrada é um rascunho de ingestão e `is_verified` permanece falso.

## Ponta de Pedras, Santarém

[Ficha](tapajos_ponta_de_pedras.json) · [Quatro trajetos](tapajos_ponta_de_pedras_osrm.json)

A [Secretaria de Turismo de Santarém](https://turismo.santarem.pa.gov.br/noticias/turismo/praia-de-ponta-de-pedras-se-prepara-para-o-xxi-festival-do-charutinho-e-deve-receber-mais-de-15-mil-visitantes-entre-14-e-16-de-novembro-fwgqmc)
identifica a comunidade do Eixo Forte e o corredor pela Everaldo Martins e estrada
vicinal. A [segunda etapa da pavimentação](https://santarem.pa.gov.br/noticias/infraestrutura/prefeitura-de-santarem-entrega-2a-etapa-da-pavimentacao-da-estrada-de-acesso-a-ponta-de-pedras-35x7a3)
não comprova o pavimento de ponta a ponta. O texto usa o nome da rodovia porque
há divergência de numeração nas [referências públicas](pindobal_origin_expansion_audit.md).

Os quatro percursos passam pela Everaldo Martins e terminam no
[nó 1576601894](https://www.openstreetmap.org/node/1576601894) (−2,4399072, −54,9159879).
As vias OSM 723615812 e 723907175 encontram-se ali, antes da via de serviço
1143756756. O [ponto da barraca nº 5](https://www.openstreetmap.org/node/6154289786)
fica a aproximadamente 47 m em linha reta. O marco da fotografia municipal na
praia não foi usado para rotear carros. A [sinalização da Sempta](https://santarem.pa.gov.br/noticias/portos/praia-de-ponta-de-pedras-recebe-placas-de-sinalizacao-para-organizar-areas-de-banho-e-embarcacoes-ywtcxm)
trata de embarcações e banho, sem atestar onde parar o carro.

## Praia do Aramanaí, Belterra

[Ficha](tapajos_aramanai.json) · [Cinco trajetos](tapajos_aramanai_osrm.json)

A [SETUR-PA, p. 41](https://www.setur.pa.gov.br/sites/default/files/iot_belterra_0.pdf#page=41)
situa a praia entre Cajutuba e São Domingos e descreve uma alternativa por Alter
do Chão. O par projetado publicado não identifica inequivocamente o datum e o
fuso. Nenhuma conversão desse par foi usada. A [Prefeitura de Belterra](https://belterra.pa.gov.br/mostrarNoticia.php?id_=235)
cita a PA-443 como acesso às praias. Essa notícia histórica não comprova as
condições atuais do ramal.

O destino foi extraído diretamente do [nó 7063590701](https://www.openstreetmap.org/node/7063590701)
(−2,7154362, −55,0010765), no encontro da via principal 723911143 com as
ruas residenciais 767708472 e 767708473. O ponto representa a chegada rodoviária
à comunidade. A praia e a área de proteção ambiental são referências distintas.
As quatro saídas de Santarém usam a BR-163, a Estrada Sete e a Estrada do
Aramanaí. A saída de Belterra vem pela Travessa Santo Antônio, Estrada Um e
Estrada Quatro antes de se juntar às duas últimas vias. Não se deve atribuir
a essas linhas o tempo de viagem indicado para o acesso por Alter do Chão.

## Percursos calculados

Cada célula mostra metros, segundos estimados e quantidade de vértices. As quatro
origens de Santarém reproduzem as entradas da [Praia do Amor](praia_do_amor_osrm_previews_2026-12-04.json).
A quinta vem da [ampliação de Pindobal](pindobal_osrm_previews_2026-12-04.json).

| Origem | Ponta de Pedras | Praia do Aramanaí |
| --- | ---: | ---: |
| Porto de Santarém | 30.694,8 / 2.943,7 / 667 | 60.704,3 / 4.126,2 / 604 |
| Aeroporto Maestro Wilson Fonseca | 26.909,9 / 2.689,6 / 560 | 65.794 / 4.450,5 / 702 |
| Terminal Rodoviário de Santarém | 27.028,8 / 2.752,8 / 637 | 57.038 / 3.994,8 / 542 |
| Parque da Cidade (Santarém) | 28.121,7 / 2.808 / 646 | 57.654,3 / 4.043,3 / 528 |
| Praça Brasil (Belterra) | Não se aplica | 14.917,7 / 1.502,3 / 100 |

O OSRM ajustou o aeroporto em 3,71 m e a Praça Brasil em 0,11 m. Nas demais
saídas e em todas as chegadas informou 0 m. No Porto, o primeiro vértice dista
0,57 m do ponto devolvido pelo motor. Coordenadas nas linhas seguem longitude e
latitude em WGS84. Os limites de cada arquivo envolvem apenas a linha da origem.

## Reprodução e revisão

O extrato [Norte de 03/12/2026](https://download.geofabrik.de/south-america/brazil/norte-261203.osm.pbf)
tem timestamp 2026-12-03T23:00:51Z. Os nós e as vias foram lidos desse PBF com
pyosmium 4.3.2. Os entroncamentos examinados não tinham marcação de acesso
restrito no extrato. Essa ausência não comprova a permissão atual de parada.
Mapas e dados derivados devem manter a atribuição [© colaboradores do OpenStreetMap, ODbL 1.0](https://www.openstreetmap.org/copyright).

Usar o mesmo diretório de grafo MLD do [ensaio de Pindobal](pindobal_origin_expansion_audit.md),
com o extrato, o grafo `norte-261203.osrm.*`, o perfil do código-fonte
`osrm-backend-26.10.0/profiles/car.lua` e o binding Windows x64
`binding_napi_v8/node_osrm.node`. Na raiz do repositório, executar
`node docs/data/tapajos_generate.cjs <diretório-do-grafo> --check`.
O modo `--generate` cria arquivos ausentes e recusa sobrescrita. Reservar esses
comandos para a preparação editorial offline, fora da suíte de testes e da CI.

O ensaio confirmou os hashes do extrato, pacote OSRM, módulo nativo e perfil,
excluiu balsas e conferiu modo de condução, extremos, métricas e limites das
nove linhas. A segunda execução reproduziu os arquivos e a verificação independente
em Python confirmou os nove SHA-256 das geometrias. Os hashes das duas capas
foram conferidos nos arquivos locais. Cada ficha contém o caminho, o crédito,
a licença e a descrição visual da imagem.

## Preflight no staging · 11/12/2026

Foram contabilizados 674 cadastros na região e 145 sem coordenadas. Nenhum
cadastro regional tinha estado editorial. Cada ficha fixa a lista de UUIDs
autorizados e o carregador revalida o vínculo vigente, as flags de origem
e o recorte de 1 km. Os totais por origem se sobrepõem.

| Destino | Elegíveis | Únicos selecionados | Porto | Aeroporto | Rodoviária | Parque | Praça Brasil |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ponta de Pedras | 181 | 144 | 140 | 5 | 42 | 71 | — |
| Praia do Aramanaí | 126 | 91 | 27 | 33 | 24 | 51 | 0 |

A saída de Belterra não tem candidato dentro do limiar. Preservar o estado
vazio nessa origem sem reutilizar resultados de Santarém. Os marcadores de
serviços essenciais da cidade têm escopo separado. [Operação](tapajos_loader.md).

## Verificação pós-carga de 11/12/2026

O carregador ativou as duas rotas com as respectivas capas. A reexecução
com os mesmos hashes retornou `changed=false` para ambas. A consulta PostGIS
independente encontrou zero divergências de origem e zero locais fora de
Pindobal. A API devolveu as nove variantes, com distância e ID de origem
coerentes entre ficha, geometria e mapa. Os totais de catálogo coincidiram
com a tabela acima. Incluindo serviços da cidade, o mapa retornou 160, 38,
69 e 97 pontos em Ponta de Pedras, e 57, 60, 51, 77 e 33 em Aramanaí,
na ordem das origens da tabela.
