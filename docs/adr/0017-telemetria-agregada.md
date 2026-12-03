# ADR 0017 — Telemetria agregada do ECOnexão

**Status:** Aceito para implementação local no escopo do painel de telemetria.

O `/admin` mostra a saúde observada pelo FastAPI e ações consentidas no app Web e Android. O backend autoriza a consulta com JWT válido e `telemetry.read` em escopo global. A capability pertence ao papel `admin`.

O FastAPI grava somente contagens agregadas por dia UTC em `app_private`. A coleta HTTP usa o método e o template da operação, a classe de status e uma faixa de latência. A coleta de uso exige uma sessão existente e consentimento específico versionado no dispositivo. O evento contém a plataforma, a ação e, para detalhe ou mapa, o ID público da rota. Cliques de contato são agrupados pelo canal. IDs de pessoas, sessões ou estabelecimentos, coordenadas, URLs, IPs e payloads ficam fora dos agregados.

As janelas de 7, 30 e 90 dias incluem o dia UTC corrente. O p95 da API representa a faixa do histograma que contém o percentil. Os 5xx são divididos pelo volume observado de requisições `/api/v1/`, excluindo health checks periódicos, preflight e a própria telemetria. Os dados de uso representam ações consentidas. O consentimento fica desligado por padrão e sua revogação interrompe os envios seguintes. A retenção é de 90 dias com expiração diária. O primeiro período começa na ativação da coleta.

Habilitar `TELEMETRY_HTTP_ENABLED` e `TELEMETRY_USAGE_ENABLED` somente após validar a migration e o expurgo no ambiente autorizado. As duas flags começam desligadas e podem ser desligadas de forma independente. Reinícios ou indisponibilidade do coletor podem causar lacunas. Consultar os health checks e logs operacionais para triagem quando a API ou o banco estiverem indisponíveis.
