
"use client";

import { useState } from "react";
import { DayPicker } from "react-day-picker";
import { ptBR } from "react-day-picker/locale";

import "react-day-picker/style.css";
import styles from "./page.module.css";

type Localizacao = {
  endereco: string;
  cidade: string;
  estado: string;
  cep: string;
};

type DadosSolicitante = {
  nome: string;
  email: string;
  telefone: string;
  localizacao: Localizacao;
};

type DetalhesSolicitacao = {
  finalidade: string;
  modalidade: string;
  quantidade: number;
};

type EspacoDaSolicitacao = {
  unidadeCOP: string;
  espaco: string;
};

type DiaSolicitacao = {
  data: string;
  horarioInicial: string;
  horarioFinal: string;
};

const dadosSolicitante: DadosSolicitante = {
  nome: "Carlos Ferreira Duarte",
  email: "carlosf.duarte8@gmail.com",
  telefone: "(61) 99832-9655",
  localizacao: {
    endereco: "Quadra 9, Lote 24B, Casa 5, Incra 08",
    cidade: "Brazlândia",
    estado: "Distrito Federal",
    cep: "72760-090",
  },
};

const detalhesSolicitacao: DetalhesSolicitacao = {
  finalidade: "Atividade de Lazer",
  modalidade: "Voleibol",
  quantidade: 30,
};

const espacoDaSolicitacao: EspacoDaSolicitacao = {
  unidadeCOP: "Brazlândia",
  espaco: "Quadra 01, Ginásio",
};

function converterData(data: string): Date {
  const [ano, mes, dia] = data.split("-").map(Number);

  return new Date(ano, mes - 1, dia);
}

function converterParaISO(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function formatarData(data: string): string {
  return converterData(data).toLocaleDateString("pt-BR");
}

function obterDiaSemana(data: string): string {
  return capitalizar(
    converterData(data).toLocaleDateString("pt-BR", {
      weekday: "long",
    })
  );
}

function formatarMes(mes: string): string {
  return capitalizar(
    converterData(`${mes}-01`).toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric",
    })
  );
}

function formatarHorario(horario: string): string {
  const [hora, minuto] = horario.split(":");

  return minuto === "00"
    ? `${hora}h`
    : `${hora}h${minuto}`;
}

function agruparDatasPorMes(
  dias: DiaSolicitacao[]
): Record<string, DiaSolicitacao[]> {
  return dias.reduce<Record<string, DiaSolicitacao[]>>(
    (grupos, dia) => {
      const chave = dia.data.substring(0, 7);

      if (!grupos[chave]) {
        grupos[chave] = [];
      }

      grupos[chave].push(dia);

      return grupos;
    },
    {}
  );
}

export default function GerarSolicitacoesPage() {
  const [dias, setDias] = useState<DiaSolicitacao[]>([]);

  const [datasSelecionadas, setDatasSelecionadas] =
    useState<Date[]>([]);

  const [horarioInicial, setHorarioInicial] =
    useState("19:00");

  const [horarioFinal, setHorarioFinal] =
    useState("22:00");

  const [quantidade, setQuantidade] = useState(
    detalhesSolicitacao.quantidade
  );

  const [erro, setErro] = useState("");

  const diasAgrupados = agruparDatasPorMes(dias);

  const mesesSelecionados = Object.keys(
    diasAgrupados
  ).sort();

  const datasAdicionadas = dias.map((dia) =>
    converterData(dia.data)
  );

  function adicionarDias() {
    setErro("");

    if (!datasSelecionadas.length) {
      setErro("Selecione pelo menos uma data.");
      return;
    }

    if (!horarioInicial || !horarioFinal) {
      setErro("Preencha os horários.");
      return;
    }

    if (horarioInicial >= horarioFinal) {
      setErro(
        "O horário final deve ser maior que o horário inicial."
      );
      return;
    }

    const novasDatas: DiaSolicitacao[] =
      datasSelecionadas.map((data) => ({
        data: converterParaISO(data),
        horarioInicial,
        horarioFinal,
      }));

    setDias((anteriores) => {
      const datasExistentes = new Set(
        anteriores.map((dia) => dia.data)
      );

      const datasValidas = novasDatas.filter(
        (dia) => !datasExistentes.has(dia.data)
      );

      return [...anteriores, ...datasValidas].sort(
        (a, b) => a.data.localeCompare(b.data)
      );
    });

    setDatasSelecionadas([]);
  }

  function removerDia(data: string) {
    setDias((anteriores) =>
      anteriores.filter((dia) => dia.data !== data)
    );

    setErro("");
  }

  function limparSelecao() {
    setDatasSelecionadas([]);
    setErro("");
  }

  function limparDatas() {
    setDias([]);
    setDatasSelecionadas([]);
    setErro("");
  }

  function gerarPDF() {
    setErro("");

    if (!dias.length) {
      setErro("Adicione pelo menos uma data.");
      return;
    }

    if (!Number.isInteger(quantidade) || quantidade <= 0) {
      setErro("Informe uma quantidade válida de pessoas.");
      return;
    }

    window.print();
  }

  return (
    <main className={styles.container}>
      {/* CONFIGURAÇÕES */}

      <section className={styles.configuracoes}>
        <div className={styles.cabecalho}>
          <h1>Gerar solicitação de espaço</h1>

          <p>
            Selecione as datas e os horários para gerar
            a solicitação de uso do espaço.
          </p>
        </div>

        <form
          className={styles.formulario}
          onSubmit={(event) => {
            event.preventDefault();
            adicionarDias();
          }}
        >
          {/* CALENDÁRIO */}

          <div className={styles.calendarioContainer}>
            <h2>Selecionar datas</h2>

            <p className={styles.textoAuxiliar}>
              Selecione todos os dias que deseja solicitar.
            </p>

            <div className={styles.calendario}>
              <DayPicker
                mode="multiple"
                locale={ptBR}
                selected={datasSelecionadas}
                onSelect={(datas) => {
                  setDatasSelecionadas(datas ?? []);
                  setErro("");
                }}
                disabled={datasAdicionadas}
                modifiers={{
                  adicionada: datasAdicionadas,
                }}
                modifiersClassNames={{
                  adicionada: styles.dataAdicionada,
                }}
                showOutsideDays
                fixedWeeks
              />
            </div>

            <div className={styles.legenda}>
              <span>
                <i className={styles.legendaSelecionada} />
                Selecionada
              </span>

              <span>
                <i className={styles.legendaAdicionada} />
                Já adicionada
              </span>
            </div>

            <div className={styles.resumoSelecao}>
              <span>
                {datasSelecionadas.length}{" "}
                {datasSelecionadas.length === 1
                  ? "data selecionada"
                  : "datas selecionadas"}
              </span>

              <button
                type="button"
                className={styles.botaoTexto}
                onClick={limparSelecao}
                disabled={!datasSelecionadas.length}
              >
                Limpar seleção
              </button>
            </div>
          </div>

          {/* CONFIGURAÇÃO DOS HORÁRIOS */}

          <div className={styles.configuracaoHorario}>
            <h2>Horários e participantes</h2>

            <p className={styles.textoAuxiliar}>
              Os horários serão aplicados a todas as
              datas selecionadas.
            </p>

            <div className={styles.camposHorario}>
              <label className={styles.campo}>
                Horário inicial

                <input
                  type="time"
                  value={horarioInicial}
                  onChange={(e) =>
                    setHorarioInicial(e.target.value)
                  }
                  required
                />
              </label>

              <label className={styles.campo}>
                Horário final

                <input
                  type="time"
                  value={horarioFinal}
                  onChange={(e) =>
                    setHorarioFinal(e.target.value)
                  }
                  required
                />
              </label>
            </div>

            <label className={styles.campo}>
              Quantidade de pessoas

              <input
                type="number"
                min={1}
                step={1}
                value={quantidade || ""}
                onChange={(e) =>
                  setQuantidade(Number(e.target.value))
                }
                required
              />
            </label>

            {/* RESUMO DAS DATAS SELECIONADAS */}

            {datasSelecionadas.length > 0 && (
              <div className={styles.datasSelecionadas}>
                <span className={styles.rotuloSelecao}>
                  Datas selecionadas
                </span>

                <div className={styles.listaDatas}>
                  {[...datasSelecionadas]
                    .sort(
                      (a, b) => a.getTime() - b.getTime()
                    )
                    .map((data) => {
                      const chave = converterParaISO(data);

                      return (
                        <button
                          type="button"
                          key={chave}
                          className={styles.chipData}
                          title="Remover da seleção"
                          onClick={() =>
                            setDatasSelecionadas(
                              (anteriores) =>
                                anteriores.filter(
                                  (item) =>
                                    converterParaISO(item) !==
                                    chave
                                )
                            )
                          }
                        >
                          {formatarData(chave)}
                          <span aria-hidden="true">×</span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <button
              type="submit"
              className={styles.botaoPrimario}
              disabled={!datasSelecionadas.length}
            >
              + Adicionar{" "}
              {datasSelecionadas.length || ""}{" "}
              {datasSelecionadas.length === 1
                ? "data"
                : "datas"}
            </button>
          </div>
        </form>

        {erro && (
          <p role="alert" className={styles.erro}>
            {erro}
          </p>
        )}

        {/* AÇÕES DO DOCUMENTO */}

        <div className={styles.rodapeConfiguracoes}>
          <div className={styles.resumoDocumento}>
            <strong>
              {dias.length}{" "}
              {dias.length === 1
                ? "data adicionada"
                : "datas adicionadas"}
            </strong>

            <span>
              {mesesSelecionados.length}{" "}
              {mesesSelecionados.length === 1
                ? "mês selecionado"
                : "meses selecionados"}
            </span>
          </div>

          <div className={styles.acoes}>
            <button
              type="button"
              className={styles.botaoSecundario}
              onClick={limparDatas}
              disabled={!dias.length}
            >
              Limpar datas
            </button>

            <button
              type="button"
              className={styles.botaoPrimario}
              onClick={gerarPDF}
              disabled={!dias.length}
            >
              Gerar PDF
            </button>
          </div>
        </div>
      </section>

      {/* PRÉ-VISUALIZAÇÃO */}

      <div className={styles.cabecalhoPrevia}>
        <h2>Pré-visualização do documento</h2>

        <span>Formato A4</span>
      </div>

      <article
        id="documento-solicitacao"
        className={styles.documento}
      >
        {/* <h1>Solicitação de Espaço – COP Brazlândia</h1> */}

        {/* DADOS DO SOLICITANTE */}

        <section className={styles.secao}>
          {/* <p>
            <strong>Nome:</strong>{" "}
            {dadosSolicitante.nome}
          </p> */}

          <p>
            <strong>E-mail:</strong>{" "}
            {dadosSolicitante.email}
          </p>

          <p>
            <strong>Telefone:</strong>{" "}
            {dadosSolicitante.telefone}
          </p>

          <p>
            <strong>Endereço:</strong>{" "}
            {dadosSolicitante.localizacao.endereco} –{" "}
            {dadosSolicitante.localizacao.cidade} –{" "}
            {dadosSolicitante.localizacao.estado
              .split(" ")
              .map((palavra) => palavra[0])
              .join("")}
          </p>

          <p>
            <strong>CEP:</strong>{" "}
            {dadosSolicitante.localizacao.cep}
          </p>
        </section>

        {/* DETALHES DA SOLICITAÇÃO */}

        <section className={styles.secao}>
          <h2>Detalhes da Solicitação</h2>

          <p>
            <strong>Finalidade do uso:</strong>{" "}
            {detalhesSolicitacao.finalidade}
          </p>

          <p>
            <strong>Modalidade esportiva:</strong>{" "}
            {detalhesSolicitacao.modalidade}
          </p>

          <p>
            <strong>Quantidade:</strong>{" "}
            {quantidade} pessoas
          </p>
        </section>

        {/* DATAS AGRUPADAS POR MÊS */}

        <section className={styles.secao}>
          <h2>Datas solicitadas</h2>

          {mesesSelecionados.map((mes) => (
            <div
              key={mes}
              className={styles.grupoMes}
            >
              <h3 className={styles.tituloMes}>
                {formatarMes(mes)}
              </h3>

              <div className={styles.tabelaContainer}>
                <table className={styles.tabela}>
                  <colgroup>
                    <col style={{ width: "24%" }} />
                    <col style={{ width: "34%" }} />
                    <col style={{ width: "28%" }} />

                    <col
                      className={styles.naoImprimir}
                      style={{ width: "14%" }}
                    />
                  </colgroup>

                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Dia da semana</th>
                      <th>Horário</th>

                      <th className={styles.naoImprimir}>
                        Ação
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {diasAgrupados[mes].map((dia) => (
                      <tr key={dia.data}>
                        <td>
                          {formatarData(dia.data)}
                        </td>

                        <td>
                          {obterDiaSemana(dia.data)}
                        </td>

                        <td>
                          {formatarHorario(
                            dia.horarioInicial
                          )}
                          {" às "}
                          {formatarHorario(
                            dia.horarioFinal
                          )}
                        </td>

                        <td
                          className={styles.naoImprimir}
                        >
                          <button
                            type="button"
                            className={styles.botaoRemover}
                            title="Remover data"
                            onClick={() =>
                              removerDia(dia.data)
                            }
                          >
                            Remover
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          {!dias.length && (
            <div
              className={`${styles.estadoVazio} ${styles.naoImprimir}`}
            >
              Nenhuma data adicionada à solicitação.
            </div>
          )}
        </section>

        {/* ESPAÇO SOLICITADO */}

        <section className={styles.secao}>
          <p>
            <strong>Unidade COP:</strong>{" "}
            {espacoDaSolicitacao.unidadeCOP}
          </p>

          <p>
            <strong>Espaço:</strong>{" "}
            {espacoDaSolicitacao.espaco}
          </p>
        </section>
      </article>
    </main>
  );
}
