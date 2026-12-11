# ADR 0018 · Trechos de Vila Socorro e recorte do Tapajós em staging

**Aceito em 11/12/2026.** O owner aprovou o plano multimodal, a migration em
staging e, separadamente, a exceção editorial descrita abaixo.

## Vila Socorro

Cada origem utiliza três trechos ordenados em `app_private.route_itinerary_segments`.
Os dois trechos terrestres têm linhas WGS84 independentes. A balsa pode ter
geometria ausente. Nesse caso, as pontas das estradas indicam as transferências.
Só publicar após confirmar acessos, forma de transferência e condições de
embarque. A prévia rodoviária dinâmica fica indisponível para esse destino.

Em geometria e mapa, `geometry.segments` contém os trechos. A identificação
do conjunto usa o UUID do primeiro trecho. A linha única e as métricas totais
ficam nulas, sem somar tempos de espera desconhecidos. O corredor considera
somente as estradas. Os limites incluem toda a geometria comprovada.
Rotas convencionais preservam o contrato e recebem uma lista vazia.

## Exceção aos ADRs 0006 e 0014

Somente em **econexao-staging**, para `rota-ponta-de-pedras`, `rota-aramanai`
e `rota-vila-socorro`,
o owner autorizou reaproveitar os locais de Pindobal que já estão públicos
e dentro de 1.000 metros do percurso exibido, por origem. A autorização cobre
vínculos novos, sem editar atores, suas fontes, seus estados ou a rota original.
Em 11/12/2026 o owner estendeu expressamente a exceção a Vila Socorro,
somente nos corredores terrestres, e confirmou a travessia de passageiros
com troca de transporte em Aninduba e chegada na comunidade.

Exigir UUID na ficha aprovada, vínculo vigente com origem pública de Pindobal,
mesma região, coordenadas, tipo e categoria elegíveis, ausência de estado
editorial e de ambiguidade de reconciliação. Excluir comércio de eventos.
Qualquer alteração do recorte exige novo preflight. A exceção não permite
republicar itens suspensos, aprovar o acervo geral ou promover dados a produção.

O carregador registra pacote e resultado em recibo. Se houver divergência,
interromper a operação. A desativação exige autorização própria e conferência
do estado posterior. Para recuperar o código, reverter a entrega do app e API
preservando a tabela aditiva privada e os dados de staging.
