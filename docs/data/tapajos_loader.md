# Operação de Ponta de Pedras e Aramanaí em staging

O [carregador](../../backend/scripts/tapajos_staging.py) aceita `ponta_de_pedras` e
`aramanai`, uma por execução. Não altera Pindobal, Praia do Amor nem os cadastros regionais.
A travessia de Vila Socorro requer outro fluxo. Não há migration neste carregador.

## Verificação

Em `backend`, use o ambiente Python 3.13 do projeto. A primeira chamada é local. As outras
duas consultam o staging em transação somente leitura. Confirme o projeto ECOnexão e
as credenciais operacionais antes de usar o arquivo de ambiente.

```powershell
python -m scripts.tapajos_staging ponta_de_pedras
python -m scripts.tapajos_staging ponta_de_pedras --env-file .env
python -m scripts.tapajos_staging aramanai --env-file .env --review-ids
```

O retorno 0 indica sucesso do modo escolhido, 2 indica pendências e 1 indica falha.
A verificação local confere a ficha e o pacote OSRM de mesmo nome em `docs/data/tapajos_*.json`.
Exige `access_verified`, geometria aprovada, capa com hash, licença, crédito, texto alternativo
e lista de UUIDs em `reviewed_actor_ids`. As imagens são processadas localmente em WebP.
As linhas precisam corresponder às quatro origens de Santarém e, em Aramanaí, à Praça Brasil.

O [SQL](../../backend/scripts/tapajos_corridors.sql) usa a região ativa `santarem-belterra`,
linha simplificada em 0,0001° e `ST_DWithin` de 1.000 metros em `geography`.
O relatório distingue cadastros sem coordenadas, candidatos, elegíveis por escopo,
publicados, vínculos revisados e rejeições. Um único vínculo reúne as flags das origens
efetivas e a menor distância observada. Esses totais não representam a paginação nem os
pins da camada da cidade.

Com `--review-ids`, a prévia de uma rota nova inclui cada UUID elegível, origens, tipo,
estado editorial, vínculo com Pindobal e aptidão para revisão de legado. Não imprime dados
de contato. Esse relatório não concede autorização editorial.

Por padrão, somente atores em estado `published` e revisados individualmente podem entrar.
A alternativa `reuse_public_pindobal: true` no pacote exige decisão explícita do owner para
o tratamento do legado em staging. Ela aceita exclusivamente UUIDs revisados que já tenham
vínculo vigente com uma origem pública de Pindobal, sem estado editorial, com tipo compatível
e fora de comércio de eventos e reconciliações ambíguas. Não promove o ator nem altera seu estado.
Uma lista vazia ou um único UUID rejeitado bloqueia a operação. Consulte os ADRs
[0006](../adr/0006-operacao-editorial-rbac.md), [0014](../adr/0014-governanca-fontes-retencao-e-publicacao.md)
e [0015](../adr/0015-taxonomia-hierarquica-e-camadas-catalogo-territorial.md).

## Aplicação e recuperação

Revise o destino, o relatório, a autorização humana e o valor `approval`. Ele cobre ficha,
snapshots, hash dos derivados, ambiente, região, rota, IDs de origens, contagens,
revisões dos atores e atribuição. O modo `--apply SHA` requer esse hash exato no mesmo
comando do preflight. A configuração do backend precisa validar staging e o provedor
aprovado. Use a credencial operacional de Storage no processo, sem registrar chaves.
Confirme previamente a fonte `acervo-econexao` e a revisão do app que substitui a prévia.

A operação repete a leitura sob o lock compartilhado em transação serializável.
O upload não sobrescreve arquivos e confere cada hash por leitura. A rota passa pelo
Publish Guard antes da ativação. O recibo em `ingestion_runs` guarda o pacote, a operação,
o papel técnico, as contagens e o hash das linhas persistidas. A mesma chamada com estado
idêntico informa `changed: false`. Identidade conflitante, curadoria posterior ou recibo
divergente impedem a repetição e a reversão.

Após falha ou perda da resposta, repita o preflight para determinar o estado persistido.
O rollback do banco não desfaz uploads. O mesmo pacote pode reutilizar objetos de conteúdo
idêntico. Confira objetos órfãos separadamente, sem excluir mídia sem autorização própria.
Para retirar a rota da vitrine, somente com autorização específica, use `--revert SHA` com
o mesmo hash e confirme a operação no terminal. A rota passa a `archived`, preservando
os vínculos, as referências, a capa e o histórico. A execução não reativa rotas arquivadas.

Após cada operação, confirme o estado pela API e no app Web. Verifique card único,
origens, geometria, métricas, catálogo, pins, alertas e capa. Ao arquivar, confirme a volta da prévia.

## Testes locais

```powershell
python -m pytest -q tests/test_tapajos_staging.py
node scripts/tapajos_rehearsal.mjs CAMINHO_DAS_DEPENDENCIAS_TEMPORARIAS
```

O ensaio usa `@electric-sql/pglite` e `@electric-sql/pglite-postgis` externos ao checkout.
Executa o SQL de corredores com tabelas reduzidas, pontos a 999, 1.000 e 1.001 metros,
estados editoriais, vínculos arquivados e as nove linhas reais. Não testa o Storage remoto.
