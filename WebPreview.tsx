import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { toBlob, toPng } from "html-to-image";

import { isSupabaseConfigured } from "./src/lib/env";
import {
  createPendencia,
  finalizarPendencia,
  listPendencias,
  Pendencia,
  PendenciaInput,
  updatePendencia
} from "./src/services/pendencias";
import "./web-preview.css";

type NumericGroup = Record<"cliente" | "agencia" | "outros" | "total", string>;

type BoardData = {
  pitStop: string;
  capacidade: string;
  vagas: string;
  mes: string;
  ocupacao: string;
  acumuladoMes: string;
  dias: Array<{ dia: string; percentual: string; atendidos: string }>;
  carrosAtendidos: NumericGroup;
  carrosPendentes: NumericGroup;
  entradaPrevista: NumericGroup;
  noShow: Record<"noShow" | "substituicao" | "acumuladoNoShow" | "acumuladoSubstituicao", string>;
  nps: Record<"mes" | "ano" | "mesAnterior" | "meta", string>;
  respondentes: Record<"promotor" | "neutro" | "detrator" | "total", string>;
  atualizadoEm: string;
  hora: string;
  responsavel: string;
};

const initialBoard: BoardData = {
  pitStop: "Imigrantes",
  capacidade: "38",
  vagas: "20",
  mes: "Junho",
  ocupacao: "121%",
  acumuladoMes: "904",
  dias: [
    { dia: "SEG", percentual: "118%", atendidos: "90" },
    { dia: "TER", percentual: "128%", atendidos: "98" },
    { dia: "QUA", percentual: "108%", atendidos: "93" },
    { dia: "QUI", percentual: "130%", atendidos: "99" },
    { dia: "SEX", percentual: "131%", atendidos: "100" },
    { dia: "SAB", percentual: "89%", atendidos: "34" },
    { dia: "DOM", percentual: "", atendidos: "" }
  ],
  carrosAtendidos: { cliente: "27", agencia: "1", outros: "6", total: "34" },
  carrosPendentes: { cliente: "0", agencia: "0", outros: "2", total: "2" },
  entradaPrevista: { cliente: "80", agencia: "0", outros: "2", total: "82" },
  noShow: {
    noShow: "12",
    substituicao: "1",
    acumuladoNoShow: "222",
    acumuladoSubstituicao: "32"
  },
  nps: { mes: "88", ano: "90", mesAnterior: "90", meta: "90" },
  respondentes: { promotor: "319", neutro: "11", detrator: "15", total: "345" },
  atualizadoEm: "13/06/2026",
  hora: "17:15",
  responsavel: "IWISON"
};

const fallbackPendencias: Pendencia[] = [
  {
    id: "mock-1",
    placa: "TXI5C79",
    modelo: "Polo",
    data_entrada: "10/06/26",
    pendencia: "Roda aro 15",
    previsao_saida: "14/06/26",
    observacao: "",
    status: "Pendente"
  },
  {
    id: "mock-2",
    placa: "TVI2G93",
    modelo: "Argo",
    data_entrada: "11/06/26",
    pendencia: "Roda aro 15",
    previsao_saida: "14/06/26",
    observacao: "",
    status: "Pendente"
  }
];

const emptyForm: PendenciaInput = {
  placa: "",
  modelo: "",
  data_entrada: "",
  pendencia: "",
  previsao_saida: "",
  observacao: "",
  status: "Pendente"
};

function toNumber(value: string) {
  const parsed = Number(String(value).replace(",", ".").replace(/[^\d.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatInteger(value: number) {
  return String(Math.max(0, Math.round(value)));
}

function calculateNps(promotor: string, neutro: string, detrator: string) {
  const promoters = toNumber(promotor);
  const neutrals = toNumber(neutro);
  const detractors = toNumber(detrator);
  const total = promoters + neutrals + detractors;

  if (!total) {
    return { total: "0", score: "0" };
  }

  return {
    total: formatInteger(total),
    score: formatInteger(((promoters - detractors) / total) * 100)
  };
}

function App() {
  const initialTab = new URLSearchParams(window.location.search).get("tab") || "Resumo";
  const [tab, setTab] = useState(initialTab);
  const [board, setBoard] = useState<BoardData>(initialBoard);
  const [pendingMode, setPendingMode] = useState<"list" | "add">("list");
  const [editingPendencia, setEditingPendencia] = useState<Pendencia | null>(null);
  const [pendencias, setPendencias] = useState<Pendencia[]>(fallbackPendencias);
  const [pendingFeedback, setPendingFeedback] = useState("");
  const [pendingLoading, setPendingLoading] = useState(false);

  async function loadPendencias() {
    if (!isSupabaseConfigured) {
      setPendencias(fallbackPendencias);
      setPendingFeedback("Configure SUPABASE_URL e SUPABASE_ANON_KEY para usar dados reais.");
      return;
    }

    setPendingLoading(true);
    setPendingFeedback("");

    try {
      setPendencias(await listPendencias());
    } catch (error) {
      setPendingFeedback(error instanceof Error ? error.message : "Erro ao carregar pendencias.");
    } finally {
      setPendingLoading(false);
    }
  }

  useEffect(() => {
    loadPendencias();
  }, []);

  return (
    <main className="phone">
      {tab === "Resumo" && <Home board={board} setBoard={setBoard} />}
      {tab === "Pendentes" && (
        <Pending
          mode={pendingMode}
          setMode={setPendingMode}
          editingPendencia={editingPendencia}
          setEditingPendencia={setEditingPendencia}
          pendencias={pendencias}
          setPendencias={setPendencias}
          feedback={pendingFeedback}
          setFeedback={setPendingFeedback}
          loading={pendingLoading}
          setLoading={setPendingLoading}
          loadPendencias={loadPendencias}
        />
      )}
      {tab === "Imagem" && <ImageExport board={board} pendencias={pendencias} />}
      {tab === "NPS" && <Nps board={board} setBoard={setBoard} />}
      {tab === "Ajustes" && <Settings board={board} setBoard={setBoard} />}
      <BottomTabs
        tab={tab}
        setTab={(nextTab) => {
          setTab(nextTab);
          if (nextTab !== "Pendentes") {
            setPendingMode("list");
            setEditingPendencia(null);
          }
        }}
      />
    </main>
  );
}

function PhoneStatus() {
  return (
    <div className="statusbar">
      <span>9:41</span>
      <div className="notch" />
      <span>▮▮ ▰</span>
    </div>
  );
}

function Home({
  board,
  setBoard
}: {
  board: BoardData;
  setBoard: React.Dispatch<React.SetStateAction<BoardData>>;
}) {
  function updateBoard<K extends keyof BoardData>(field: K, value: BoardData[K]) {
    setBoard((current) => ({ ...current, [field]: value }));
  }

  function updateNumericGroup(group: "carrosAtendidos" | "carrosPendentes" | "entradaPrevista", field: keyof NumericGroup, value: string) {
    setBoard((current) => {
      const nextGroup = {
        ...current[group],
        [field]: value
      };

      if (field !== "total") {
        nextGroup.total = formatInteger(
          toNumber(nextGroup.cliente) + toNumber(nextGroup.agencia) + toNumber(nextGroup.outros)
        );
      }

      return { ...current, [group]: nextGroup };
    });
  }

  function updateGroup(group: "noShow" | "nps", field: string, value: string) {
    setBoard((current) => ({
      ...current,
      [group]: {
        ...current[group],
        [field]: value
      }
    }));
  }

  function updateRespondentes(field: keyof BoardData["respondentes"], value: string) {
    setBoard((current) => {
      const respondentes = { ...current.respondentes, [field]: value };
      const calculated = calculateNps(respondentes.promotor, respondentes.neutro, respondentes.detrator);

      return {
        ...current,
        respondentes: { ...respondentes, total: calculated.total },
        nps: { ...current.nps, mes: calculated.score }
      };
    });
  }

  function updateDay(index: number, field: "percentual" | "atendidos", value: string) {
    setBoard((current) => ({
      ...current,
      dias: current.dias.map((day, dayIndex) =>
        dayIndex === index ? { ...day, [field]: value } : day
      )
    }));
  }

  return (
    <section className="screen home">
      <div className="greenTop">
        <PhoneStatus />
        <div className="appbar">
          <button className="iconButton">☰</button>
          <h1>Gestao de Manutencao</h1>
          <button className="iconButton">♧</button>
        </div>
        <div className="locationRow">
          <span>Pit Stop {board.pitStop}</span>
          <button className="monthPill">{board.mes} ▣</button>
        </div>
      </div>

      <div className="content overlap">
        <div className="topStats">
          <EditableMiniCard icon="♧" label="Capacidade" value={board.capacidade} onChange={(value) => updateBoard("capacidade", value)} />
          <EditableMiniCard icon="▰" label="Vagas" value={board.vagas} onChange={(value) => updateBoard("vagas", value)} />
        </div>

        <article className="occupancy">
          <div className="trend">↗</div>
          <div>
            <span>Ocupacao</span>
            <EditableBigValue value={board.ocupacao} onChange={(value) => updateBoard("ocupacao", value)} />
          </div>
          <div className="divider" />
          <div>
            <span>Acumulado</span>
            <EditableBigValue className="yellowNumber" value={board.acumuladoMes} onChange={(value) => updateBoard("acumuladoMes", value)} />
          </div>
        </article>

        <div className="gridCards">
          <EditableMetric label="Carros atendidos" value={board.carrosAtendidos.total} icon="▰" onChange={(value) => updateNumericGroup("carrosAtendidos", "total", value)} readOnly />
          <EditableMetric label="Entrada prevista" value={board.entradaPrevista.total} icon="▣" onChange={(value) => updateNumericGroup("entradaPrevista", "total", value)} readOnly />
          <EditableMetric label="Pendentes" value={board.carrosPendentes.total} icon="!" warning onChange={(value) => updateNumericGroup("carrosPendentes", "total", value)} readOnly />
          <EditableMetric label="NPS (mes)" value={board.nps.mes} icon="☆" onChange={(value) => updateGroup("nps", "mes", value)} readOnly />
        </div>

        <div className="days boardDays">
          {board.dias.map((day, index) => (
            <article key={day.dia}>
              <b>{day.dia}</b>
              <input value={day.percentual} onChange={(event) => updateDay(index, "percentual", event.target.value)} />
              <input value={day.atendidos} onChange={(event) => updateDay(index, "atendidos", event.target.value)} />
            </article>
          ))}
        </div>

        <BoardSection title="Identificacao">
          <BoardField label="Pit Stop" value={board.pitStop} onChange={(value) => updateBoard("pitStop", value)} />
          <BoardField label="Mes" value={board.mes} onChange={(value) => updateBoard("mes", value)} />
        </BoardSection>

        <EditableNumericSection title="Carros atendidos" group={board.carrosAtendidos} onChange={(field, value) => updateNumericGroup("carrosAtendidos", field, value)} />
        <EditableNumericSection title="Carros pendentes" group={board.carrosPendentes} onChange={(field, value) => updateNumericGroup("carrosPendentes", field, value)} />
        <EditableNumericSection title="Entrada prevista" group={board.entradaPrevista} onChange={(field, value) => updateNumericGroup("entradaPrevista", field, value)} />

        <BoardSection title="No-show / substituicao">
          <BoardField label="No-show" value={board.noShow.noShow} onChange={(value) => updateGroup("noShow", "noShow", value)} />
          <BoardField label="Substituicao" value={board.noShow.substituicao} onChange={(value) => updateGroup("noShow", "substituicao", value)} />
          <BoardField label="Acum. no-show" value={board.noShow.acumuladoNoShow} onChange={(value) => updateGroup("noShow", "acumuladoNoShow", value)} />
          <BoardField label="Acum. subst." value={board.noShow.acumuladoSubstituicao} onChange={(value) => updateGroup("noShow", "acumuladoSubstituicao", value)} />
        </BoardSection>

        <BoardSection title="Relatorio NPS">
          <BoardField label="Mes" value={board.nps.mes} onChange={(value) => updateGroup("nps", "mes", value)} readOnly />
          <BoardField label="Ano" value={board.nps.ano} onChange={(value) => updateGroup("nps", "ano", value)} />
          <BoardField label="Mes anterior" value={board.nps.mesAnterior} onChange={(value) => updateGroup("nps", "mesAnterior", value)} />
          <BoardField label="Meta" value={board.nps.meta} onChange={(value) => updateGroup("nps", "meta", value)} />
        </BoardSection>

        <BoardSection title="Respondentes NPS">
          <BoardField label="Promotor" value={board.respondentes.promotor} onChange={(value) => updateRespondentes("promotor", value)} />
          <BoardField label="Neutro" value={board.respondentes.neutro} onChange={(value) => updateRespondentes("neutro", value)} />
          <BoardField label="Detrator" value={board.respondentes.detrator} onChange={(value) => updateRespondentes("detrator", value)} />
          <BoardField label="Total" value={board.respondentes.total} onChange={(value) => updateRespondentes("total", value)} readOnly />
        </BoardSection>

        <BoardSection title="Atualizacao">
          <BoardField label="Atualizado em" value={board.atualizadoEm} onChange={(value) => updateBoard("atualizadoEm", value)} />
          <BoardField label="Hora" value={board.hora} onChange={(value) => updateBoard("hora", value)} />
          <BoardField label="Responsavel" value={board.responsavel} onChange={(value) => updateBoard("responsavel", value)} />
        </BoardSection>
      </div>
    </section>
  );
}

function EditableNumericSection({
  title,
  group,
  onChange
}: {
  title: string;
  group: NumericGroup;
  onChange: (field: keyof NumericGroup, value: string) => void;
}) {
  return (
    <BoardSection title={title}>
      <BoardField label="Cliente" value={group.cliente} onChange={(value) => onChange("cliente", value)} />
      <BoardField label="Agencia" value={group.agencia} onChange={(value) => onChange("agencia", value)} />
      <BoardField label="Outros" value={group.outros} onChange={(value) => onChange("outros", value)} />
      <BoardField label="Total" value={group.total} onChange={(value) => onChange("total", value)} readOnly />
    </BoardSection>
  );
}

function EditableMiniCard({ icon, label, value, onChange }: { icon: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <article className="miniCard editableMiniCard">
      <i>{icon}</i>
      <div>
        <span>{label}</span>
        <input value={value} onChange={(event) => onChange(event.target.value)} />
      </div>
    </article>
  );
}

function EditableMetric({ label, value, icon, warning, onChange, readOnly }: { label: string; value: string; icon: string; warning?: boolean; onChange: (value: string) => void; readOnly?: boolean }) {
  return (
    <article className="metricCard editableMetricCard">
      <span>{label}</span>
      <input value={value} readOnly={readOnly} onChange={(event) => onChange(event.target.value)} />
      <i className={warning ? "warn" : ""}>{icon}</i>
    </article>
  );
}

function EditableBigValue({ value, className, onChange }: { value: string; className?: string; onChange: (value: string) => void }) {
  return <input className={`bigInlineInput ${className ?? ""}`} value={value} onChange={(event) => onChange(event.target.value)} />;
}

function BoardSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="boardSection">
      <h2>{title}</h2>
      <div className="boardGrid">{children}</div>
    </article>
  );
}

function BoardField({ label, value, onChange, readOnly }: { label: string; value: string; onChange: (value: string) => void; readOnly?: boolean }) {
  return (
    <label className="boardField">
      <span>{label}</span>
      <input value={value} readOnly={readOnly} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function ImageExport({ board, pendencias }: { board: BoardData; pendencias: Pendencia[] }) {
  const exportRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("");

  async function downloadPng() {
    if (!exportRef.current) return;
    setStatus("Gerando PNG...");
    const dataUrl = await toPng(exportRef.current, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: "#08bf70"
    });
    const link = document.createElement("a");
    link.download = `gestao-manutencao-${board.pitStop.toLowerCase().replace(/\s+/g, "-")}.png`;
    link.href = dataUrl;
    link.click();
    setStatus("PNG baixado.");
  }

  async function sharePng() {
    if (!exportRef.current) return;
    setStatus("Preparando imagem...");
    const blob = await toBlob(exportRef.current, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: "#08bf70"
    });

    if (!blob) {
      setStatus("Nao foi possivel gerar a imagem.");
      return;
    }

    const file = new File([blob], `gestao-manutencao-${board.pitStop}.png`, { type: "image/png" });
    const canShareFile = "canShare" in navigator && navigator.canShare?.({ files: [file] });

    if (canShareFile) {
      await navigator.share({
        title: "Gestao de Manutencao",
        text: `Quadro Pit Stop ${board.pitStop}`,
        files: [file]
      });
      setStatus("Imagem enviada para compartilhamento.");
      return;
    }

    await downloadPng();
    setStatus("Seu navegador nao compartilha arquivos direto. PNG baixado para enviar no WhatsApp.");
  }

  return (
    <section className="screen pendingScreen imageScreen">
      <div className="greenTop compact">
        <PhoneStatus />
        <div className="appbar">
          <span className="iconSpacer" />
          <h1>Gerar imagem</h1>
          <span className="iconSpacer" />
        </div>
      </div>
      <div className="content pendingList">
        <div className="imageActions">
          <button onClick={sharePng}>Compartilhar / WhatsApp</button>
          <button className="outlineAction" onClick={downloadPng}>Baixar PNG</button>
        </div>
        {status ? <div className="notice">{status}</div> : null}
        <div className="exportPreviewWrap">
          <ExportBoard refNode={exportRef} board={board} pendencias={pendencias} />
        </div>
      </div>
    </section>
  );
}

function ExportBoard({
  refNode,
  board,
  pendencias
}: {
  refNode: React.RefObject<HTMLDivElement | null>;
  board: BoardData;
  pendencias: Pendencia[];
}) {
  const rows = [...pendencias, ...fallbackPendencias].slice(0, 8);

  return (
    <div className="exportBoard" ref={refNode}>
      <div className="exportStripe stripeOne" />
      <div className="exportStripe stripeTwo" />
      <header className="exportHeader">
        <h1>GESTAO DE MANUTENCAO</h1>
        <div className="exportLogo">
          <strong>zarp</strong>
          <span>Pit Stop</span>
        </div>
      </header>

      <div className="exportMeta">
        <Cell label="PIT STOP:" value={board.pitStop.toUpperCase()} wide />
        <Cell label="CAPACIDADE:" value={board.capacidade} />
        <Cell label="N° DE VAGAS:" value={board.vagas} />
        <Cell label="MES:" value={board.mes.toUpperCase()} />
      </div>

      <section className="exportOccupancy">
        <h2>OCUPACAO</h2>
        {board.dias.map((day) => (
          <div className="dayColumn" key={day.dia}>
            <b>{day.dia}</b>
            <span>%</span>
            <span>A</span>
            <strong>{day.percentual}</strong>
            <strong>{day.atendidos}</strong>
          </div>
        ))}
        <div className="dayColumn accumulated">
          <b>ACUMULADO MES</b>
          <span>%</span>
          <span>A</span>
          <strong>{board.ocupacao}</strong>
          <strong>{board.acumuladoMes}</strong>
        </div>
      </section>

      <div className="exportMiniGrid">
        <ExportBox title="CARROS ATENDIDOS" data={board.carrosAtendidos} />
        <ExportBox title="CARROS PENDENTES" data={board.carrosPendentes} />
        <ExportBox title="RELATORIO NPS" data={{ mes: board.nps.mes, ano: board.nps.ano, mesAnterior: board.nps.mesAnterior, meta: board.nps.meta }} labels={["MES", "ANO", "MES ANTERIOR", "META"]} />
        <ExportBox title="ENTRADA PREVISTA" data={board.entradaPrevista} />
        <ExportBox title="NO-SHOW / SUBSTITUICAO" data={board.noShow} labels={["NO-SHOW", "SUBSTITUICAO", "ACUMULADO MES", "ACUMULADO MES"]} />
        <ExportBox title="RESPONDENTES NPS" data={board.respondentes} labels={["PROMOTOR", "NEUTRO", "DETRATOR", "TOTAL"]} />
      </div>

      <section className="exportPending">
        <h2>CARROS PENDENTES EM SERVICO</h2>
        <div className="exportPendingHead">
          <span>PLACA</span>
          <span>MODELO</span>
          <span>ENTRADA</span>
          <span>PENDENCIA</span>
          <span>PREVISAO DE SAIDA</span>
        </div>
        {Array.from({ length: 9 }).map((_, index) => {
          const row = rows[index];
          return (
            <div className="exportPendingRow" key={index}>
              <span>{row?.placa ?? ""}</span>
              <span>{row?.modelo?.toUpperCase() ?? ""}</span>
              <span>{row?.data_entrada ?? ""}</span>
              <span>{row?.pendencia?.toUpperCase() ?? ""}</span>
              <span>{row?.previsao_saida ?? ""}</span>
            </div>
          );
        })}
      </section>

      <footer className="exportFooter">
        <Cell label="ATUALIZADO EM:" value={board.atualizadoEm} />
        <Cell label="HORA:" value={board.hora} />
        <Cell label="RESPONSAVEL:" value={board.responsavel.toUpperCase()} wide />
      </footer>
    </div>
  );
}

function Cell({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "exportCell wide" : "exportCell"}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ExportBox({
  title,
  data,
  labels
}: {
  title: string;
  data: Record<string, string>;
  labels?: string[];
}) {
  const entries = Object.values(data).slice(0, 4);
  const defaultLabels = ["CLIENTE", "AGENCIA", "OUTROS", "TOTAL"];

  return (
    <div className="exportBox">
      <h3>{title}</h3>
      <div>
        {entries.map((value, index) => (
          <FragmentCell key={`${title}-${index}`} label={(labels ?? defaultLabels)[index]} value={value} />
        ))}
      </div>
    </div>
  );
}

function FragmentCell({ label, value }: { label: string; value: string }) {
  return (
    <>
      <span>{label}</span>
      <strong>{value}</strong>
    </>
  );
}

function Pending({
  mode,
  setMode,
  editingPendencia,
  setEditingPendencia,
  pendencias,
  setPendencias,
  feedback,
  setFeedback,
  loading,
  setLoading,
  loadPendencias
}: {
  mode: "list" | "add";
  setMode: (mode: "list" | "add") => void;
  editingPendencia: Pendencia | null;
  setEditingPendencia: (pendencia: Pendencia | null) => void;
  pendencias: Pendencia[];
  setPendencias: React.Dispatch<React.SetStateAction<Pendencia[]>>;
  feedback: string;
  setFeedback: (value: string) => void;
  loading: boolean;
  setLoading: (value: boolean) => void;
  loadPendencias: () => Promise<void>;
}) {
  async function handleSave(input: PendenciaInput) {
    if (!isSupabaseConfigured) {
      const localItem: Pendencia = {
        ...input,
        id: editingPendencia?.id ?? `local-${Date.now()}`,
        observacao: input.observacao ?? ""
      };
      setPendencias((current) =>
        editingPendencia
          ? current.map((item) => (item.id === editingPendencia.id ? localItem : item))
          : [localItem, ...current]
      );
      setEditingPendencia(null);
      setMode("list");
      setFeedback("Supabase nao configurado. Alteracao salva apenas nesta sessao.");
      return;
    }

    setLoading(true);
    setFeedback("");

    try {
      if (editingPendencia) {
        await updatePendencia(editingPendencia.id, input);
      } else {
        await createPendencia(input);
      }

      await loadPendencias();
      setEditingPendencia(null);
      setMode("list");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Erro ao salvar pendencia.");
    } finally {
      setLoading(false);
    }
  }

  async function handleFinish(id: string) {
    if (!isSupabaseConfigured) {
      setPendencias((current) => current.filter((item) => item.id !== id));
      setFeedback("Supabase nao configurado. Finalizacao aplicada apenas nesta sessao.");
      return;
    }

    setLoading(true);
    setFeedback("");

    try {
      await finalizarPendencia(id);
      await loadPendencias();
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Erro ao finalizar pendencia.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="screen pendingScreen">
      <div className="greenTop compact">
        <PhoneStatus />
        <div className="appbar">
          <button
            className="iconButton"
            onClick={() => {
              setEditingPendencia(null);
              setMode("list");
            }}
          >
            ‹
          </button>
          <h1>{mode === "list" ? "Pendentes em Servico" : "Adicionar Pendencia"}</h1>
          <span className="iconSpacer" />
        </div>
      </div>

      <div className="content pendingList">
        {feedback ? <div className="notice">{feedback}</div> : null}
        {loading ? <div className="notice">Carregando...</div> : null}

        {mode === "list" ? (
          <>
            {pendencias.map((item) => (
              <article className="vehicleCard" key={item.id}>
                <div className="vehicleHeader">
                  <div>
                    <h2>{item.placa}</h2>
                    <p>{item.modelo}</p>
                  </div>
                  <span>{item.status}</span>
                </div>
                <Info icon="▣" label="Entrada" value={item.data_entrada} />
                <Info icon="⌕" label="Pendencia" value={item.pendencia} />
                <Info icon="▣" label="Saida prevista" value={item.previsao_saida} />
                <div className="vehicleActions">
                  <button
                    className="outline"
                    onClick={() => {
                      setEditingPendencia(item);
                      setMode("add");
                    }}
                  >
                    ✎ Editar
                  </button>
                  <button onClick={() => handleFinish(item.id)}>✓ Finalizar</button>
                </div>
              </article>
            ))}

            <button
              className="addButton"
              onClick={() => {
                setEditingPendencia(null);
                setMode("add");
              }}
            >
              ＋ Adicionar pendencia
            </button>
          </>
        ) : (
          <AddPending pendencia={editingPendencia} onSave={handleSave} />
        )}
      </div>
    </section>
  );
}

function AddPending({ pendencia, onSave }: { pendencia: Pendencia | null; onSave: (input: PendenciaInput) => Promise<void> }) {
  const initialValue = useMemo<PendenciaInput>(
    () =>
      pendencia
        ? {
            placa: pendencia.placa,
            modelo: pendencia.modelo,
            data_entrada: pendencia.data_entrada,
            pendencia: pendencia.pendencia,
            previsao_saida: pendencia.previsao_saida,
            observacao: pendencia.observacao ?? "",
            status: pendencia.status
          }
        : emptyForm,
    [pendencia]
  );
  const [form, setForm] = useState<PendenciaInput>(initialValue);

  useEffect(() => {
    setForm(initialValue);
  }, [initialValue]);

  function updateForm(field: keyof PendenciaInput, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await onSave({
      ...form,
      placa: form.placa.trim().toUpperCase(),
      modelo: form.modelo.trim(),
      data_entrada: form.data_entrada.trim(),
      pendencia: form.pendencia.trim(),
      previsao_saida: form.previsao_saida.trim(),
      observacao: form.observacao?.trim() || "",
      status: "Pendente"
    });
  }

  return (
    <form className="formCard" onSubmit={handleSubmit}>
      <div className="formHero">
        <div>
          <span>{pendencia ? "Editar pendencia" : "Nova pendencia"}</span>
          <strong>{pendencia ? pendencia.placa : "Servico"}</strong>
        </div>
        <i>⌗</i>
      </div>
      <Field label="Placa" placeholder="Digite a placa" value={form.placa} onChange={(value) => updateForm("placa", value)} />
      <Field label="Modelo" placeholder="Digite o modelo" value={form.modelo} onChange={(value) => updateForm("modelo", value)} />
      <div className="twoFields">
        <Field label="Entrada" placeholder="DD/MM/AA" value={form.data_entrada} onChange={(value) => updateForm("data_entrada", value)} />
        <Field label="Saida" placeholder="DD/MM/AA" value={form.previsao_saida} onChange={(value) => updateForm("previsao_saida", value)} />
      </div>
      <Field label="Pendencia" placeholder="Roda aro 15" value={form.pendencia} onChange={(value) => updateForm("pendencia", value)} />
      <label className="field">
        Observacao
        <textarea placeholder="Detalhes adicionais" value={form.observacao ?? ""} onChange={(event) => updateForm("observacao", event.target.value)} />
      </label>
      <button className="scanButton" type="button">⌗ Escanear / Ler codigo</button>
      <button className="saveButton" type="submit">✓ {pendencia ? "Salvar alteracoes" : "Salvar pendencia"}</button>
    </form>
  );
}

function Nps({ board, setBoard }: { board: BoardData; setBoard: React.Dispatch<React.SetStateAction<BoardData>> }) {
  function updateRespondentes(field: keyof BoardData["respondentes"], value: string) {
    setBoard((current) => {
      const respondentes = { ...current.respondentes, [field]: value };
      const calculated = calculateNps(respondentes.promotor, respondentes.neutro, respondentes.detrator);
      return {
        ...current,
        respondentes: { ...respondentes, total: calculated.total },
        nps: { ...current.nps, mes: calculated.score }
      };
    });
  }

  return (
    <section className="screen pendingScreen">
      <div className="greenTop compact">
        <PhoneStatus />
        <div className="appbar">
          <span className="iconSpacer" />
          <h1>NPS</h1>
          <span className="iconSpacer" />
        </div>
      </div>
      <div className="content pendingList">
        <article className="npsHero">
          <span>NPS mes</span>
          <strong>{board.nps.mes}</strong>
          <p>Meta {board.nps.meta} • Mes anterior {board.nps.mesAnterior}</p>
        </article>
        <BoardSection title="Respondentes NPS">
          <BoardField label="Promotor" value={board.respondentes.promotor} onChange={(value) => updateRespondentes("promotor", value)} />
          <BoardField label="Neutro" value={board.respondentes.neutro} onChange={(value) => updateRespondentes("neutro", value)} />
          <BoardField label="Detrator" value={board.respondentes.detrator} onChange={(value) => updateRespondentes("detrator", value)} />
          <BoardField label="Total" value={board.respondentes.total} onChange={(value) => updateRespondentes("total", value)} readOnly />
        </BoardSection>
      </div>
    </section>
  );
}

function Settings({ board, setBoard }: { board: BoardData; setBoard: React.Dispatch<React.SetStateAction<BoardData>> }) {
  return (
    <section className="screen pendingScreen">
      <div className="greenTop compact">
        <PhoneStatus />
        <div className="appbar">
          <span className="iconSpacer" />
          <h1>Ajustes</h1>
          <span className="iconSpacer" />
        </div>
      </div>
      <div className="content pendingList">
        <article className="settingsCard">
          <BoardField label="Mes de referencia" value={board.mes} onChange={(value) => setBoard((current) => ({ ...current, mes: value }))} />
          <BoardField label="Pit Stop" value={board.pitStop} onChange={(value) => setBoard((current) => ({ ...current, pitStop: value }))} />
          <Info icon="♧" label="Notificacoes" value="Ativas" />
        </article>
        <button className="settingsAction outlineAction">↓ Exportar dados</button>
        <button className="settingsAction">↻ Atualizar dados</button>
      </div>
    </section>
  );
}

function Field({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="field">
      {label}
      <input placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} required />
    </label>
  );
}

function Metric({ label, value, icon, warning }: { label: string; value: string; icon: string; warning?: boolean }) {
  return (
    <article className="metricCard">
      <span>{label}</span>
      <strong>{value}</strong>
      <i className={warning ? "warn" : ""}>{icon}</i>
    </article>
  );
}

function Info({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="infoRow">
      <span><i>{icon}</i>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function BottomTabs({ tab, setTab }: { tab: string; setTab: (tab: string) => void }) {
  const tabs = [
    ["Resumo", "⌂"],
    ["Pendentes", "☷"],
    ["Imagem", "▣"],
    ["NPS", "☆"],
    ["Ajustes", "⚙"]
  ];

  return (
    <nav className="tabbar">
      {tabs.map(([name, icon]) => (
        <button className={tab === name ? "active" : ""} key={name} onClick={() => setTab(name)}>
          <span>{icon}</span>
          {name}
        </button>
      ))}
    </nav>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
