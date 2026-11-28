# Validação da área pública de vôlei

Execute `npm run test:e2e` (ou `yarn test:e2e`). Antes da primeira execução,
instale o navegador com `npx playwright install chromium`.
Para usar um Chromium já instalado, defina `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

O Playwright inicia um serviço de dados fictícios na porta 3101 e uma instância
separada do Next na porta 3100, com saída em `.next-e2e`. As credenciais de teste
substituem as do `.env`; os testes não acessam nem alteram o banco real.
As duas portas precisam estar livres. O servidor normal da porta 3000 pode continuar aberto.

São verificadas as páginas reais de jogos, detalhes de encontro, cadastro,
ajuda e login, com 320, 390, 768 e 1280 px nos temas claro e escuro.
Os cenários incluem títulos e nomes compridos, vagas reservadas e formulário de
emergência. Os testes verificam vazamento horizontal e fundos claros no modo
escuro, e geram capturas completas em `test-results/` para revisão visual.
Também verificam o tema antes da hidratação, filtros e falhas de cópia de links.
Em desenvolvimento, verificam que o HTML e os scripts usam o mesmo identificador
de execução, renovado pelos comandos `dev` e `dev:turbopack` a cada inicialização.
Os arquivos estáticos de desenvolvimento usam `no-store` para impedir a mistura
de código cliente antigo com HTML novo. `hydration-stability.spec.ts` verifica
as atualizações automáticas do painel sem recarregar o documento, navegação de
volta e a recuperação do React sem avisos sobre scripts. A inicialização do tema
também é verificada antes de carregar o JavaScript do Next.
As capturas são artefatos de revisão, não comparações automáticas com imagens de referência.

Os testes unitários (`npm test`) cobrem o cálculo de vagas, a inicialização do
tema e os métodos de cópia, além das regras já existentes.

`access-profiles.spec.ts` verifica criação de perfis, convite e ativação de conta,
revogação, aprovação restrita e impressão sem dados privados. A fixture controla
as permissões localmente; os testes de banco em `supabase/access-profiles.test.ts`
verificam as negativas de autorização, revogação durante a sessão, separação de
aprovação/ativação, chamada e prioridade de membros na liberação de convidados.

`notices.spec.ts` verifica o lembrete informativo no jogo e na impressão,
ciência explícita sem inscrição automática e os controles de exigência e
conferência do responsável. `supabase/notices.test.ts` cobre versões, períodos de
publicação, RLS, as três exigências e a preservação de confirmações e cancelamentos.

`notices.spec.ts` cobre publicação, ciência, responsáveis, editor com formatação persistida, segmentação privada de membros e convidados, impressão e layout de 320 px nos dois temas. Os testes do banco em `supabase/notices.test.ts` verificam também RLS, destinatários, versões e autorização de leitura por token pessoal.

`member-list.spec.ts` cobre busca, ordenação, filtro por dia de aula e validação de turma, aplicação/descarte de filtros no Sheet e ações de edição com Tooltip em 320 px escuro e 1440 px claro. `member-list.test.ts` separa aulas validadas, declarações pendentes e preferências de jogo.

`member-editor.spec.ts` verifica os rascunhos ao alternar abas, salvamento das seções, pontos e convidados, responsáveis de menores, aprovação de cadastro e confirmações administrativas. A fixture registra as gravações para comprovar que cancelar não altera dados e que uma falha mantém o modal aberto para nova tentativa.

`guest-members.spec.ts` verifica mesclagem e promoção sem alterar inscrições, erro com nova tentativa, validação de dados obrigatórios, aviso público contendo apenas o nome e alteração de nível no próprio cadastro da lista, preservando os filtros. Inclui celular no tema escuro e desktop no tema claro. As regras reais de autorização, duplicidade, vínculo, idade e proteção contra dupla inscrição ficam em `supabase/guest-members.test.ts`.

`pending-skill-levels.spec.ts` cobre avaliação sequencial com fila estável após revalidação, rascunhos ao navegar, falha e nova tentativa sem avançar, retomada de pessoas puladas e respeito à busca da lista. Fechar sem salvar não grava uma avaliação. O fluxo é exercitado no celular escuro e desktop claro.

Para verificar também o CSS otimizado de produção, compile com `VOLLEY_E2E=1`
e execute a suíte com `VOLLEY_E2E_PRODUCTION=1`. Exemplo em PowerShell:

```powershell
$env:VOLLEY_E2E = "1"
$env:NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:3101"
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-publishable-key"
$env:SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key"
npm run build
$env:VOLLEY_E2E_PRODUCTION = "1"
npm run test:e2e
Remove-Item Env:VOLLEY_E2E, Env:VOLLEY_E2E_PRODUCTION
Remove-Item Env:NEXT_PUBLIC_SUPABASE_URL, Env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, Env:SUPABASE_SERVICE_ROLE_KEY
```
