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

## Medidas e temas

`design-tokens.css` concentra a escala: corpo de 14 px, rótulos de 13 px, texto auxiliar de 12 px, seções de 20 px e controles de 48 px. Os campos usam 16 px no celular para evitar zoom ao receber foco. Cards usam os tokens de raio, preenchimento e sombra; barras de ferramentas podem usar `size="sm"` e ícones usam `size="icon"`.

`primitives.css` aplica o contrato dos controles apenas à área do vôlei. As cores vêm dos tokens `--vm-*` de `color-mode.css`, incluindo diálogos e o tema escuro. CSS de tela descreve grades, colunas e posições. Para alterar uma medida global, ajuste o token; para uma exceção recorrente, acrescente uma variante ao componente.

A folha de impressão da portaria e o placar em tela cheia preservam seu formato específico. Não remova os estilos de impressão ao ajustar a apresentação na tela.

## Membros e convidados

`guestStandbyNotice` concentra a regra apresentada no jogo, cadastro do convidado e impressão. Incluir um convidado sempre mantém a espera; nem a atualização pública nem a inclusão administrativa de membros promovem convidados. `GuestReleasePanel` usa `volei_admin_release_guest`, que exige administrador, dia do jogo, horário mínimo configurado, saída de membro registrada na quadra, vaga física e ausência de membros aguardando. O banco também protege alterações diretas de status. A lista pública separa convidados, e a ocupação desconta quem já saiu sem apagar o histórico de confirmação.

A portaria inclui convidados na tabela separada, com o aviso de participação condicionada; isso não confirma vaga para jogar. As linhas manuais continuam completando 18 nomes contando os convidados. A migration `202611180008` corrige convidados confirmados prematuramente em jogos atuais/futuros sem chegadas registradas e aproveita as vagas para membros já na espera, preservando inscrições e histórico de jogos iniciados/concluídos.

## Validação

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
