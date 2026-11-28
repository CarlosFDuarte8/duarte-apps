# Interface do vôlei

O padrão atende às rotas `/volei` e `/admin/volei`. `VoleiShell` fornece a navegação e um único `VolleyPage`, incluindo fundo, largura, respiros e adaptação para celular.

## Componentes

- `VolleyPageHeader`: cabeçalho de página com título, descrição e ações. Use `VolleyHero` diretamente apenas quando precisar da variante de destaque do login.
- `VolleyCard` e `VolleyFormCard`: painéis e formulários. `VolleyCard` aceita `as="section"`, `as="article"`, `as="header"` e `as="aside"` para manter a semântica.
- `VolleySectionHeader`: título, descrição, ícone e ações de uma seção.
- `VolleyHeroDetail`: status, valor e informação auxiliar dentro do cabeçalho, como o prazo de inscrição do encontro.
- `VolleyMetric`: indicador comum, com opções de link, filtro por clique, ícone e tom.
- `VolleyMetrics`: grade responsiva dos indicadores; mantém as mesmas colunas e espaçamentos nas diferentes telas.
- `Button`, `Input`, `NativeSelect`, `Textarea` e `InputGroup`: controles compartilhados. `Button` oferece `loading`/`loadingText`, `variant` e `size`; `PhoneInput` mantém a formatação internacional.
- `VolleyFilterSheet`: painel lateral com Sheet do shadcn, foco e teclado do Radix, campos roláveis e rodapé fixo. O portal recebe os mesmos tokens e controles da área, sem criar outro `main`. Alterações só são aplicadas pelo botão; fechar descarta a seleção temporária.
- `VolleyIconLink`: ação por ícone com Tooltip do shadcn e nome acessível. Envolva a lista em um único `TooltipProvider`. Os wrappers preservam `data-slot="button"` nos triggers para manter a aparência dos controles compartilhados.
- `VolleyModal` e `VolleyConfirmation`: janelas de formulário e confirmação com foco do Radix, controles compartilhados e proteção contra fechamento durante o envio. A confirmação fecha apenas depois do sucesso; erros ficam no próprio modal.

`MemberListControls` mantém busca e ordenação na barra, filtros avançados no painel e seleções removíveis ao lado da contagem. `member-list.ts` centraliza busca, filtros e ordenação sem alterar os dados recebidos. O filtro de aula é independente da preferência de jogo: por padrão considera dias validados e declarados; **Turma validada** exige horário conferido e nenhuma alteração pendente; **Aguardando validação** considera a declaração atual (ou a turma antiga sem horário). Os dados de turma continuam exclusivos do administrador principal.

`MemberEditor` compõe resumo e abas **Cadastro**, **Participação** e **Histórico**. Os painéis permanecem montados e ficam ocultos ao alternar abas, preservando rascunhos locais de contato, foto, emergência, turma e preferências. Cada formulário mantém seu próprio botão de salvar e as mesmas server actions. `MemberContactForm`, `MemberAdminActions` e `MemberPoints` isolam contato, confirmações administrativas e ajustes de pontuação. Bloqueio, ativação, liberação de aparelho e exclusão pedem confirmação; pontos usam um modal com operação, quantidade e motivo. A conferência dos responsáveis aparece apenas para menores, e os convidados continuam acessíveis pelo histórico. `embedded` permite compor os formulários existentes de turma, preferências e nível dentro de `VolleyCard` sem duplicar molduras ou títulos.

## Mesclagem e avaliação rápida

`GuestMembershipActions` oferece mesclagem e promoção por `VolleyModal`, disponíveis apenas ao administrador principal. A migration `202611280001_volei_guest_members.sql` cria vínculos privados por convite: nenhuma inscrição, fila, chamada ou chave da quadra é transferida automaticamente. Convites anteriores da mesma pessoa (nome normalizado e telefone iguais) são vinculados e aparecem em **Histórico como convidado** no membro. A mesclagem completa apenas campos vazios; a promoção exige telefone e nascimento, aprova o novo membro e mantém pendente a conferência de participação/turma. Fotos são copiadas para objetos independentes. Links públicos antigos não podem editar o cadastro de membro.

O formulário público usa `volei_guest_member_names` (apenas servidor, navegador identificado) para verificar nome completo, ignorando caixa, espaços e acentos. A resposta contém somente nomes; um trigger também impede convites por nome/telefone já pertencente a membro, inclusive por RPCs antigos. Homônimos precisam de revisão da organização; nomes semelhantes não causam mesclagem automática.

`QuickSkillLevel` reutiliza `SkillLevelForm` e `VolleyModal` na lista de membros. A avaliação permanece privada e salvar preserva busca e filtros.

`PendingSkillLevels` abre uma sessão de avaliação dos membros ativos, aprovados, sem bloqueio e sem nível da lista filtrada, na ordem exibida. A fila da sessão permanece estável durante as revalidações. Anterior/Próximo mantêm rascunhos por pessoa sem gravar; Salvar e próximo registra um nível antes de avançar. Falhas permanecem no membro atual. Ao concluir, a sessão mostra quantos foram avaliados e permite retomar os que foram pulados. Fechar descarta somente escolhas ainda não salvas. O formulário compartilhado exige nível de 1 a 5 nesse fluxo; a edição individual mantém a opção de remover a avaliação.

## Medidas e temas

`design-tokens.css` concentra a escala: corpo de 14 px, rótulos de 13 px, texto auxiliar de 12 px, seções de 20 px e controles de 48 px. Os campos usam 16 px no celular para evitar zoom ao receber foco. Cards usam os tokens de raio, preenchimento e sombra; barras de ferramentas podem usar `size="sm"` e ícones usam `size="icon"`.

`primitives.css` aplica o contrato dos controles apenas à área do vôlei. As cores vêm dos tokens `--vm-*` de `color-mode.css`, incluindo diálogos e o tema escuro. CSS de tela descreve grades, colunas e posições. Para alterar uma medida global, ajuste o token; para uma exceção recorrente, acrescente uma variante ao componente.

A folha de impressão da portaria e o placar em tela cheia preservam seu formato específico. Não remova os estilos de impressão ao ajustar a apresentação na tela.

## Membros e convidados

`guestStandbyNotice` concentra a regra apresentada no jogo, cadastro do convidado e impressão. Incluir um convidado sempre mantém a espera; nem a atualização pública nem a inclusão administrativa de membros promovem convidados. `GuestReleasePanel` usa `volei_admin_release_guest`, que exige administrador, dia do jogo, horário mínimo configurado, saída de membro registrada na quadra, vaga física e ausência de membros aguardando. O banco também protege alterações diretas de status. A lista pública separa convidados, e a ocupação desconta quem já saiu sem apagar o histórico de confirmação.

A portaria inclui convidados na tabela separada, com o aviso de participação condicionada; isso não confirma vaga para jogar. As linhas manuais continuam completando 18 nomes contando os convidados. A migration `202611180008` corrige convidados confirmados prematuramente em jogos atuais/futuros sem chegadas registradas e aproveita as vagas para membros já na espera, preservando inscrições e histórico de jogos iniciados/concluídos.

## Acessos e perfis

`/admin/volei/acessos` permite ao responsável criar perfis e escolher tarefas de inscrições, chamada, quadra, convidados, impressão, aprovação e ativação/inativação de membros. A migration `202611180009_volei_access_profiles.sql` cria os perfis iniciais Gestão da quadra, Portaria e Aprovação de membros, sem conceder acesso automaticamente.

Escolha um membro aprovado e ativo, um perfil e seu e-mail pessoal. Contas novas recebem um link individual para definir senha em `/volei/ativar-acesso`; o responsável copia e compartilha o link, sem envio automático de e-mail. Contas existentes usam a senha atual. **Gerar novo link** renova o convite ou permite redefinir a senha. Depois, o auxiliar entra em `/volei/entrar` com a própria conta.

`permissions.ts` centraliza o catálogo, `access.ts` valida a sessão e `management-data.ts` recebe consultas limitadas do banco. As rotas ficam no grupo `(volley-access)`, separado das escalas, preservando as URLs. Menu e ações seguem as permissões, e o banco também valida cada operação. Suspender perfil, revogar acesso, inativar ou bloquear o membro retira as permissões de sessões já abertas. Perfis e alterações de situação são auditados.

Auxiliares não recebem dados pessoais, contatos de emergência, credenciais ou acesso às escalas. Configurações, pontos, criação/exclusão de cadastros e jogos e gestão de perfis continuam exclusivos do responsável. Não amplie `is_volei_admin()` para incluir auxiliares. Ações operacionais usam `volei_has_permission` e mantêm as regras de capacidade, prioridade e liberação de convidados.

## Central de avisos

`/admin/volei/avisos` permite ao responsável publicar, programar por data, arquivar e editar avisos gerais, para menores, somente membros, somente convidados ou pessoas selecionadas. Os dois primeiros públicos aparecem na central pública; os demais são privados e nunca vão para impressão ou quadra. `volei_notice_recipients` associa destinatários sem enviar a lista de pessoas nos DTOs públicos/pessoais. Cada edição mantém um snapshot em `volei_notice_versions`; a ciência fica vinculada ao membro e à versão exata, com data. A leitura nunca confirma presença. Um aviso sobre suspensão não altera o bloqueio do membro, que continua sendo uma ação administrativa separada.

`NoticeEditor` carrega Tiptap somente na administração, com SSR desativado no editor para preservar a hidratação. O texto aceita negrito, itálico, sublinhado, subtítulos, listas, links HTTPS e caminhos da área de vôlei, incluindo um atalho para `/volei/meu-cadastro`. `rich-text.ts` limita estrutura, tamanho e links; `NoticeRichText` renderiza elementos React, sem injetar HTML. `body_document` guarda a formatação; `body` é derivado no servidor/banco para compatibilidade com avisos antigos. Prévia, feed, cadastro e impressão compartilham o renderer.

Convidados recebem avisos informativos no acesso pessoal de cadastro e em `/volei/convidado/[token]/avisos`. A segunda rota continua disponível depois do encontro; a validade da edição do perfil não muda. O administrador pode copiar esse link no cadastro do convidado. É um acesso por posse do link: compartilhe apenas com o destinatário. A sessão do patrocinador, sozinha, não dá acesso aos avisos. Seleções de convidados correspondem à inscrição em um encontro, identificada no seletor. Avisos não aprovam membros nem liberam convidados para jogar. A migration `202611180011_volei_notice_editor_recipients.sql` adiciona essa segmentação e protege leitura, ciência e impressão no banco.

Links legados de membros deixam de abrir dados pessoais e avisos depois que o cadastro passa a usar celular: a rota encaminha para Meu cadastro, que exige o navegador vinculado. Cadastros sem celular continuam usando o token individual como antes.

Os modos são **Somente informar**, **Exigir ciência** e **Exigir ciência e conferência presencial** (apenas membros menores). A migration `202611180010_volei_notices.sql` publica inicialmente só uma orientação informativa para os menores procurarem a organização ao chegar. Nenhuma exigência de documento é ativada por padrão. O link opcional da declaração deve ser HTTPS e pode ser preenchido depois da definição com a direção.

`NoticeFeed` reutiliza cards, títulos, checkbox e botões da área, aparece nos jogos, no cadastro identificado e em `/volei/avisos`. `BirthRegistrationNotices` mostra orientações no formulário depois do nascimento; o endpoint público retorna somente os textos publicados em vigor. A sessão verificada recebe sua própria situação de leitura, sem expor a idade de outros participantes. `NoticePrint` inclui apenas as instruções públicas marcadas para a folha da portaria. Esses avisos destacados também aparecem no controle da quadra em modo de consulta, sem registrar a ciência do participante pela conta do operador.

As exigências são verificadas no banco em `volei_respond`, na promoção de filas e em um trigger de confirmação. Confirmados anteriores não são removidos; cancelamento e correções de chamada continuam disponíveis. Conferências de responsável são invalidadas quando o nascimento muda. Convidados continuam sujeitos à liberação manual existente; estes controles automáticos de cadastro são para membros. Auxiliares não recebem os registros de conferência ou permissão para publicar avisos.

## Validação dos avisos

Execute `npm run typecheck`, `npm test` e `npm run test:e2e`. Os testes de navegador usam o Supabase simulado em `e2e/supabase-fixture.mjs`; as credenciais fictícias e a sessão de administrador desse servidor não concedem acesso ao ambiente real.

## Grupo do WhatsApp

`WhatsAppGroupCard` e `WhatsAppGroupPrint` reutilizam o convite configurado em `/admin/volei/configuracoes`. A geração do QR code e a leitura do banco ficam no servidor. A lista local usa um componente cliente separado para receber o mesmo convite sem perder os dados do navegador. Veja [configuração e manutenção](./WHATSAPP.md).

## Nascimento e identificação de menores

`BirthDateField` é compartilhado entre inscrição, conferência e edição de perfil. Novos membros precisam informar nascimento; membros antigos conferem ou completam a data antes da próxima confirmação, inclusive pelo link individual. Datas já preenchidas não podem ser apagadas. Cancelamentos e aprovações administrativas são preservados.

A idade mínima é de 14 anos completos no dia do cadastro/conferência em Brasília, sem antecipar pelo dia do encontro. `profile.ts` centraliza a regra e o limite do calendário; o banco também valida inscrições, alterações de nascimento e novas entradas na fila, inclusive administrativas. Datas antigas abaixo do limite exigem correção e aparecem no filtro administrativo “Nascimento: conferir idade mínima”. A atualização não adivinha nascimentos nem apaga participações históricas. Convidados continuam com nascimento opcional; quando informado, ele também deve respeitar o limite.

`MemberAccessForm` é o fluxo único de celular, identificação e pedido de cadastro, usado por Meu cadastro e pela página do jogo. Um número desconhecido abre nome e `ParticipationFields` na própria tela. `requestMembership` chama o mesmo RPC de cadastro com evento opcional: sem evento, não depende de agenda; com evento, apenas usa sua data na declaração da turma. Nunca cria presença. Aprovação administrativa, restrição de navegador, unicidade e idade mínima continuam no banco. `MembershipNotice` mantém o mesmo aviso de aprovação pendente nas duas telas.

`ProfilePhotoField` compartilha seleção, prévia, recorte e remoção entre inscrição e edição do perfil. Foto é opcional e privada; o servidor valida e reprocessa com `prepareProfilePhoto`. No cadastro inicial, o upload precede a transação que salva a pessoa e o vínculo da foto juntos, mantendo a aprovação pendente e a repetição segura. `RequiredMark` sinaliza os campos obrigatórios sem alterar seus nomes acessíveis. `ParticipationFields` sempre mostra a pergunta se é aluno: somente “Sim” mostra e exige dias e horário. Não há uma etapa extra para quem não é aluno.

Datas e idades ficam no cadastro privado e no painel administrativo. A conferência recebe os dados do próprio participante para preenchimento; após a conferência, esses valores não são enviados à página do jogo. As listas públicas e folhas de impressão não incluem nascimento, idade ou horário da turma. Os filtros administrativos separam menores de 18, maiores e nascimento desconhecido.

A migration `202611170002_volei_birth_dates.sql` mantém cadastros antigos sem nascimento. Números continuam únicos em E.164 e dispositivos continuam únicos. Um índice adicional evita nome completo + nascimento repetidos, ignorando acentos, caixa e espaços extras. Homônimos com datas diferentes são permitidos. Um novo pedido com o mesmo nome de um cadastro antigo sem data orienta a recuperar o cadastro com o responsável. A importação da lista antiga continua sendo uma recuperação de legado; os importados completam nascimento ao confirmar presença.

## Conferência de turma e horários de inscrição

`ParticipationFields` é usado no cadastro novo e em `ParticipationReview`, a modal de conferência antes da primeira confirmação após a atualização. O nascimento continua obrigatório. A pergunta sobre ser aluno fica sempre visível; dias e início da aula aparecem somente para alunos. A faixa das 18h não é oferecida a menores; o banco também verifica essa restrição. A declaração fica pendente até o administrador conferir a turma em `MemberStudent`; o filtro “Turmas aguardando validação” reúne pedidos e turmas antigas sem horário. Alterações de nascimento exigem nova conferência e invalidam o horário de turma aprovado.

As migrations `202611180003` e `202611180004` e `participation-policy.ts` usam a mesma regra, com idade na data do jogo: adultos da turma das 18h, validada naquele dia da semana, abrem às 0h da véspera; demais adultos às 22h da véspera; menores às 8h do dia, até 18h ou um prazo anterior definido no jogo. Demais participantes seguem o prazo do encontro. Não há confirmação automática do grupo principal. Vagas já confirmadas são preservadas; a prioridade ordena a espera, sem expulsar confirmados. Convidados continuam após os membros e sujeitos à liberação.

Todos os caminhos públicos chegam à validação de `volei_respond`, inclusive RPCs e links antigos. O administrador continua podendo incluir fora da janela até a chamada ser concluída. Uma conferência válida salva o perfil mesmo quando a inscrição ainda não abriu, e retorna uma mensagem sem afirmar que a presença foi confirmada. Não exponha idade, classificação ou a regra da turma prioritária nos dados de apresentação `AdmissionWindow` ou nas listas públicas.

`PersonNameInput` padroniza maiúsculas ao sair do campo, sem deslocar o cursor durante a digitação; novos cadastros e edições também normalizam no servidor. `formatPersonName` e `personInitials` centralizam as partículas em minúsculas e as iniciais do primeiro e último nomes significativos (Abigail de Jesus → AJ).
