# ECO-2623 · Vila Socorro, Lago Grande, Santarém

**Itinerário confirmado pelo owner em 11/12/2026.** “Confirmo a travessia de
passageiros com troca de transporte em Aninduba e chegada na comunidade.”
A [ficha editorial](tapajos_vila_socorro.json) orienta o viajante a embarcar sem
o carro em Santarém, trocar de transporte no Porto do Aninduba e seguir pela
Translago até a comunidade. O owner não confirmou horários nem parada regulamentada.
Em decisão separada autorizou o recorte dos estabelecimentos já públicos em Pindobal.

O [arquivo de pesquisa](tapajos_vila_socorro_trechos.json) preserva o ensaio
original com quatro aproximações, `ferry: null` e um trecho terrestre comum.
O valor nulo registra a ausência de geometria fluvial. O itinerário deve exibir
a travessia como etapa de passageiros separada, sem ligar as margens por uma reta.

## Embarque e transferência

A [Prefeitura de Santarém, 29/07/2026](https://santarem.pa.gov.br/noticias/turismo/rumo-ao-lago-grande-saiba-como-chegar-a-vila-socorro-sede-do-ii-festival-gastronomico-e-turistico-ooze5z)
descreve saída de balsa perto do Terminal Hidroviário, cerca de três horas de
navegação até o Porto do Aninduba e mais 35 km de estrada até a vila. Trata-se de
orientação para o festival. Ela não estabelece frequência, operação sazonal,
fila ou regras atuais para embarcar o próprio carro.

| Ponto | Referência no extrato de 03/12/2026 | Evidência e limite |
| --- | --- | --- |
| Santarém, Prainha | [Nó 6662228156](https://www.openstreetmap.org/node/6662228156), −2,4237792, −54,6963031 | A via de serviço [708997689](https://www.openstreetmap.org/way/708997689) dá acesso à extremidade mapeada. A [Prefeitura em 2020](https://santarem.pa.gov.br/noticias/gerais/apos-reuniao-no-dnit-terminal-de-cargas-e-passageiros-sera-repassado-a-prefeitura-de-santarem-2003cb0911fc-5b52-4787-83fa-bb689053f5d7) identificou a rampa para Aninduba na Prainha. Falta confirmar o limite de circulação pública e o local de espera. |
| Travessia | [Via 976794279](https://www.openstreetmap.org/way/976794279) | OSM registra `route=ferry`, `motor_vehicle=no`. O [Decreto municipal 234/2026, art. 3º, II](https://transparencia.santarem.pa.gov.br/storage/attachments/decreto-no-2342026-gappms-de-20-de-fevereiro-de-2026-qTHq1F.pdf#page=2) menciona o Píer 2 para embarcações regionais destinadas a Aninduba. Isso não identifica a rampa de embarque de veículos. |
| Aninduba | [Nó 9039094273](https://www.openstreetmap.org/node/9039094273), −2,1769175, −54,9121862 | O acesso [976794278](https://www.openstreetmap.org/way/976794278) liga o terminal ao sistema viário. Neste itinerário, o passageiro desembarca e troca de transporte para o trecho terrestre. |
| Vila Socorro | [Nó viário 3312655980](https://www.openstreetmap.org/node/3312655980), −2,2727172, −55,1522888 | Referência residencial a 17 m do [ponto da vila atribuído ao IBGE no OSM](https://www.openstreetmap.org/node/416652636). Não há confirmação de parada turística nesse ponto. |

O [convênio de recuperação das vicinais, p. 2](https://transparencia.santarem.pa.gov.br/storage/attachments/semap-convenio-no-1542022-setran-63ab8d6f53989.pdf#page=2)
localiza a entrada de Vila Socorro em 02°17′11,4″ S, 55°08′24,9″ O. O trecho
calculado passa pelo [nó 5393485775](https://www.openstreetmap.org/node/5393485775),
a menos de 10 m dessa referência, e segue pela via 559150342 até a vila.
A [justificativa de obra da praça](https://transparencia.santarem.pa.gov.br/storage/attachments/justificativa-634d7ca9c445c.pdf#page=1)
informa uma longitude de 55°28′34,24″ O, incompatível com essa entrada e com
a extensão descrita pela Prefeitura. Esse ponto foi descartado para roteamento.

## Ensaio local sem navegação fluvial

| Trecho rodoviário | Metros | Segundos estimados | Vértices |
| --- | ---: | ---: | ---: |
| Porto de Santarém → terminal | 1.103,5 | 198,3 | 28 |
| Aeroporto → terminal | 14.842,5 | 995,8 | 265 |
| Rodoviária → terminal | 5.436,6 | 501,6 | 97 |
| Parque da Cidade → terminal | 3.553 | 407,1 | 60 |
| Porto do Aninduba → Vila Socorro pela Translago | 35.826,6 | 3.353,9 | 629 |

O Porto usado como origem no aplicativo e a referência da balsa são pontos
distintos. Os 56 minutos modelados no trecho final diferem dos cerca de 40
minutos informados para o festival. Nenhum dos valores inclui espera ou travessia.

Seguir o [preparo do grafo local](tapajos_acessos.md#reprodução-e-revisão) e usar
`node docs/data/tapajos_generate.cjs <diretório-do-grafo> --check --vila-only`.
O modo `--generate --vila-only` recusa sobrescrever o arquivo. As cinco linhas
usam OSRM 26.10.0, perfil automotivo, MLD, exclusão de balsa e geometria completa.
Dados [© colaboradores do OpenStreetMap, ODbL 1.0](https://www.openstreetmap.org/copyright).

## Capa autorizada

Em 11/12/2026, o owner autorizou a foto local
[`vila-socorro-1.png`](../../econexao-app/assets/images/vila-socorro-1.png)
com crédito **Acervo ECOnexão** e licença `PROPRIETARY`. SHA-256
`283faf8041fe8feec5e4ffd36053f15fe54317c38e79524001bbae229889cd30`.
Texto alternativo registrado na ficha “Uma casa cercada de árvores na margem
oposta do lago, vista entre troncos e folhas.”

## Critérios para liberar a ficha

1. Preservar o aviso de travessia de passageiros e troca em Aninduba, sem
   prometer embarque de veículos, horários, tarifas ou transporte disponível na chegada.
2. Usar a chegada na comunidade como referência. Verificar os derivados da capa.
3. Representar as transferências, os modos e a indisponibilidade de estimativa
   fluvial na API, no detalhe e no mapa. Não unir as duas margens por uma reta,
   calcular duração total incompleta nem oferecer navegação automática de carro pelo rio.
4. Calcular o corredor dos segmentos terrestres por origem, revisar os vínculos
   e verificar o fluxo em staging antes de substituir a prévia.

## Prévia técnica de 11/12/2026

Em `backend`, executar `python -m scripts.tapajos_vila_socorro --env-file .env`.
O comando é somente leitura. Ele valida as cinco linhas e os três derivados
da capa. O recorte usa MultiLineString sem segmento sobre o rio. A simulação
inicial com simplificação encontrou 162 candidatos. O preflight final usa as
linhas integrais exibidas pelo mapa, com 161 elegíveis e 142 locais únicos
selecionados. As origens compartilham locais.

| Origem | Elegíveis | Selecionados |
| --- | ---: | ---: |
| Porto | 35 | 31 |
| Aeroporto | 155 | 137 |
| Rodoviária | 138 | 122 |
| Parque da Cidade | 107 | 95 |

O owner autorizou o subconjunto já público em Pindobal conforme o
[ADR 0018](../adr/0018-tapajos-trechos-e-reuso-staging.md), sem incluir o rio.
A migration 20261211114110 foi aplicada em
staging e verificada com RLS, sem acesso direto por anon ou authenticated.

## Verificação pós-carga em staging

Em 11/12/2026 a API retornou quatro origens com três trechos cada. O mapa
mostrou 61, 157, 142 e 123 marcadores respectivamente na ordem da tabela,
incluindo serviços essenciais da cidade. Os totais de catálogo corresponderam
aos selecionados. A conferência PostGIS dos 142 vínculos não encontrou
divergências de origem ou registros fora de Pindobal. Os quatro trechos de
balsa permanecem sem linha e sem duração. A capa WebP respondeu HTTP 200
com crédito Acervo ECOnexão. A reexecução devolveu `changed=false`.
