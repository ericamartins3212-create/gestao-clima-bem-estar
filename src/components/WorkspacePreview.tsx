import React, { useState, useEffect } from "react";
import { EvaluationRecord } from "../types";
import { generateClimaPdf } from "../utils/pdfGenerator";
import { Database, Folder, ChevronRight, FileSpreadsheet, Download, ExternalLink, Calendar, Search, Link2, AlertCircle, Trash2 } from "lucide-react";

interface WorkspacePreviewProps {
  evaluations: EvaluationRecord[];
  onDeleteEvaluation: (id: string) => void;
}

export default function WorkspacePreview({ evaluations, onDeleteEvaluation }: WorkspacePreviewProps) {
  const [currentTab, setCurrentTab] = useState<"sheets" | "drive">("sheets");
  const [searchTerm, setSearchTerm] = useState("");
  const [config, setConfig] = useState<{ googleSheetsConfigured: boolean; spreadsheetId: string; method: string } | null>(null);

  useEffect(() => {
    fetch("/api/config")
      .then((res) => res.json())
      .then((data) => setConfig(data))
      .catch((err) => console.log("Servidor em modo offline ou carregamento inicial:", err));
  }, []);

  // Drive Navigation State
  const [drivePath, setDrivePath] = useState<string[]>([]); // ["Clima_Organizacional", "2026", "07", "Produção"]

  // Google Sheets column labels
  const columns = [
    "Data",
    "Hora",
    "Nome",
    "CPF",
    "Email",
    "Cargo",
    "Setor",
    "Líder",
    "Pontuação Geral",
    "Deseja RH",
    "Status",
    "DOCUMENTO",
    "AÇÕES"
  ];

  // Filter evaluations for Sheets search
  const filteredEvals = evaluations.filter((ev) => {
    const search = searchTerm.toLowerCase();
    return (
      ev.userName.toLowerCase().includes(search) ||
      ev.setor.toLowerCase().includes(search) ||
      ev.lider.toLowerCase().includes(search) ||
      ev.matricula.toLowerCase().includes(search)
    );
  });

  // Navigate back in Drive
  const handleDriveBack = (index: number) => {
    setDrivePath(drivePath.slice(0, index));
  };

  // Render Directory listing for simulated Google Drive
  const renderDriveExplorer = () => {
    // Current directory contents depend on the drivePath depth
    // Depth 0: Show "Clima_Organizacional" folder
    if (drivePath.length === 0) {
      return (
        <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <button
            onClick={() => setDrivePath(["Clima_Organizacional"])}
            className="p-5 bg-white border border-slate-200 hover:border-slate-400 hover:shadow-sm rounded-xl transition-all flex flex-col items-center gap-3 text-center"
          >
            <Folder className="h-10 w-10 text-amber-500 fill-amber-100" />
            <span className="text-xs font-bold text-slate-700">Clima_Organizacional</span>
          </button>
        </div>
      );
    }

    // Depth 1 (Inside Clima_Organizacional): Show Years
    if (drivePath.length === 1 && drivePath[0] === "Clima_Organizacional") {
      const years = Array.from(new Set(evaluations.map((ev) => ev.date.split("-")[0])));
      return (
        <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
          {years.map((yr) => (
            <button
              key={yr}
              onClick={() => setDrivePath(["Clima_Organizacional", yr])}
              className="p-5 bg-white border border-slate-200 hover:border-slate-400 hover:shadow-sm rounded-xl transition-all flex flex-col items-center gap-3 text-center"
            >
              <Folder className="h-10 w-10 text-amber-500 fill-amber-100" />
              <span className="text-xs font-bold text-slate-700">{yr}</span>
            </button>
          ))}
        </div>
      );
    }

    // Depth 2 (Inside Clima_Organizacional/[Year]): Show Months
    if (drivePath.length === 2 && drivePath[0] === "Clima_Organizacional") {
      const targetYear = drivePath[1];
      const months = Array.from(
        new Set(
          evaluations
            .filter((ev) => ev.date.split("-")[0] === targetYear)
            .map((ev) => ev.date.split("-")[1])
        )
      );

      const monthNames: Record<string, string> = {
        "01": "Janeiro", "02": "Fevereiro", "03": "Março", "04": "Abril",
        "05": "Maio", "06": "Junho", "07": "Julho", "08": "Agosto",
        "09": "Setembro", "10": "Outubro", "11": "Novembro", "12": "Dezembro"
      };

      return (
        <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
          {months.map((m) => (
            <button
              key={m}
              onClick={() => setDrivePath(["Clima_Organizacional", targetYear, m])}
              className="p-5 bg-white border border-slate-200 hover:border-slate-400 hover:shadow-sm rounded-xl transition-all flex flex-col items-center gap-3 text-center"
            >
              <Folder className="h-10 w-10 text-amber-500 fill-amber-100" />
              <span className="text-xs font-bold text-slate-700">{monthNames[m] || m} ({m})</span>
            </button>
          ))}
        </div>
      );
    }

    // Depth 3 (Inside Clima_Organizacional/[Year]/[Month]): Show Sectors
    if (drivePath.length === 3 && drivePath[0] === "Clima_Organizacional") {
      const targetYear = drivePath[1];
      const targetMonth = drivePath[2];
      const sectors = Array.from(
        new Set(
          evaluations
            .filter((ev) => {
              const [yr, m] = ev.date.split("-");
              return yr === targetYear && m === targetMonth;
            })
            .map((ev) => ev.setor)
        )
      );

      return (
        <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
          {sectors.map((sec) => (
            <button
              key={sec}
              onClick={() => setDrivePath(["Clima_Organizacional", targetYear, targetMonth, sec])}
              className="p-5 bg-white border border-slate-200 hover:border-slate-400 hover:shadow-sm rounded-xl transition-all flex flex-col items-center gap-3 text-center"
            >
              <Folder className="h-10 w-10 text-amber-500 fill-amber-100" />
              <span className="text-xs font-bold text-slate-700">{sec}</span>
            </button>
          ))}
        </div>
      );
    }

    // Depth 4 (Inside Clima_Organizacional/[Year]/[Month]/[Sector]): Show PDFs!
    if (drivePath.length === 4 && drivePath[0] === "Clima_Organizacional") {
      const [_, targetYear, targetMonth, targetSector] = drivePath;
      const filteredFiles = evaluations.filter((ev) => {
        const [yr, m] = ev.date.split("-");
        return yr === targetYear && m === targetMonth && ev.setor === targetSector;
      });

      return (
        <div className="p-4 space-y-2">
          {filteredFiles.map((file) => (
            <div
              key={file.id}
              className="p-3 bg-white border border-slate-200 hover:border-slate-300 rounded-xl transition-all flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5">
                {/* PDF icon representation */}
                <div className="h-10 w-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center font-bold text-xs">
                  PDF
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-700 block">{file.userName}.pdf</span>
                  <span className="text-[10px] text-slate-400 font-mono block">
                    Data: {file.date} | Cargo: {file.cargo} | Matrícula: {file.matricula}
                  </span>
                </div>
              </div>

              <button
                onClick={() => generateClimaPdf(file, true)}
                className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar PDF
              </button>
            </div>
          ))}
          {filteredFiles.length === 0 && (
            <p className="text-xs text-slate-400 italic text-center py-6">Nenhum laudo encontrado nesta pasta.</p>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden animate-fade-in" id="workspace_preview_card">
      {/* Switch Header */}
      <div className="bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-slate-800 rounded-xl text-emerald-400">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">Sincronização com Google Workspace</h3>
            {config?.googleSheetsConfigured ? (
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                  <span className="h-1 w-1 rounded-full bg-emerald-400 animate-pulse"></span>
                  CONEXÃO REAL ATIVA
                </span>
                <span className="text-[10px] text-slate-400 font-mono hidden md:inline truncate max-w-[180px]" title={config.spreadsheetId}>
                  Sheet: {config.spreadsheetId.substring(0, 10)}...
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/20">
                  <span className="h-1 w-1 rounded-full bg-amber-400"></span>
                  MODO SIMULADO
                </span>
                <span className="text-[10px] text-slate-400 font-mono hidden md:inline">
                  Configure o .env para gravação real
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex bg-slate-800 p-1 rounded-xl">
          <button
            onClick={() => setCurrentTab("sheets")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              currentTab === "sheets"
                ? "bg-slate-900 text-emerald-400 shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Google Sheets Mestre
          </button>

          <button
            onClick={() => setCurrentTab("drive")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              currentTab === "drive"
                ? "bg-slate-900 text-amber-400 shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Folder className="h-4 w-4" />
            Google Drive Files
          </button>
        </div>
      </div>

      {/* VIEW: GOOGLE SHEETS */}
      {currentTab === "sheets" && (
        <div className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Planilha de Monitoramento de Clima, Liderança e Bem-Estar</h4>
              <p className="text-[11px] text-slate-500">Mapeamento sincronizado em tempo real. Linhas destacadas em vermelho indicam alertas ativos.</p>
            </div>

            {/* Search Input */}
            <div className="relative max-w-xs w-full">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Pesquisar na planilha..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 outline-none focus:border-slate-400"
              />
            </div>
          </div>

          {/* Grid Layout Representing a Google Sheet with colors */}
          <div className="border border-slate-200 rounded-xl overflow-hidden shadow-inner max-h-[460px] overflow-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-100 z-10 border-b border-slate-200 text-[10px] font-bold text-slate-600 uppercase tracking-wider font-mono">
                <tr>
                  <th className="p-3 text-center border-r border-slate-200">#</th>
                  {columns.map((c, idx) => (
                    <th key={idx} className="p-3 border-r border-slate-200 last:border-0">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-[11px] font-mono text-slate-700">
                {filteredEvals.map((row, idx) => {
                  const isRedAlert = row.alertsTriggered.length > 0;
                  return (
                    <tr
                      key={row.id}
                      className={`hover:bg-slate-50 transition-all ${
                        isRedAlert ? "bg-red-50/70 hover:bg-red-50 text-red-950" : ""
                      }`}
                    >
                      <td className="p-3 text-center font-bold border-r border-slate-200 text-slate-400">{idx + 1}</td>
                      <td className="p-3 border-r border-slate-200 whitespace-nowrap">{row.date}</td>
                      <td className="p-3 border-r border-slate-200 whitespace-nowrap">{row.time}</td>
                      <td className="p-3 border-r border-slate-200 whitespace-nowrap font-sans font-semibold text-slate-900">{row.userName}</td>
                      <td className="p-3 border-r border-slate-200 whitespace-nowrap">{row.signature.cpf}</td>
                      <td className="p-3 border-r border-slate-200 whitespace-nowrap">{row.userEmail}</td>
                      <td className="p-3 border-r border-slate-200 whitespace-nowrap">{row.cargo}</td>
                      <td className="p-3 border-r border-slate-200 whitespace-nowrap">{row.setor}</td>
                      <td className="p-3 border-r border-slate-200 whitespace-nowrap">{row.lider}</td>
                      <td className="p-3 border-r border-slate-200 text-center font-bold">
                        <span className={`px-2 py-0.5 rounded ${
                          row.overallScore <= 39 ? "bg-red-100 text-red-700" : row.overallScore <= 69 ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
                        }`}>
                          {row.overallScore}
                        </span>
                      </td>
                      <td className="p-3 border-r border-slate-200 text-center">
                        {row.answers.obj_deseja_rh ? "Sim (🚨)" : "Não"}
                      </td>
                      <td className="p-3 border-r border-slate-200">
                        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold ${
                          isRedAlert ? "bg-red-200 text-red-800" : "bg-emerald-100 text-emerald-800"
                        }`}>
                          {isRedAlert ? "Alerta Ativo" : "OK"}
                        </span>
                      </td>
                      <td className="p-3 border-r border-slate-200 text-center whitespace-nowrap font-sans font-semibold">
                        <button
                          onClick={() => generateClimaPdf(row, true)}
                          className="text-indigo-600 hover:text-indigo-800 font-semibold underline inline-flex items-center gap-1"
                        >
                          DOCUMENTO
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      </td>
                      <td className="p-3 text-center whitespace-nowrap">
                        <button
                          onClick={() => onDeleteEvaluation(row.id)}
                          className="p-1.5 hover:bg-red-100 rounded text-slate-400 hover:text-red-600 transition-all"
                          title="Apagar Resposta"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW: GOOGLE DRIVE */}
      {currentTab === "drive" && (
        <div className="p-6 space-y-4">
            <div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Mapeamento de Laudos de Clima e Bem-Estar</h4>
              <p className="text-[11px] text-slate-500">
                Estrutura hierárquica automática de arquivamento no Drive: <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-[10px]">Drive/Clima_Organizacional/Ano/Mês/Setor/Colaborador.pdf</code>
              </p>
            </div>

          {/* Breadcrumbs Navigation */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-1.5 text-xs text-slate-600 font-medium">
            <button
              onClick={() => setDrivePath([])}
              className="hover:text-slate-900 font-semibold flex items-center gap-1"
            >
              <Database className="h-4 w-4" />
              Drive
            </button>

            {drivePath.map((folder, index) => (
              <React.Fragment key={index}>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <button
                  onClick={() => handleDriveBack(index + 1)}
                  className={`hover:text-slate-900 capitalize font-semibold ${
                    index === drivePath.length - 1 ? "text-slate-900 underline" : ""
                  }`}
                >
                  {folder}
                </button>
              </React.Fragment>
            ))}
          </div>

          {/* Drive Directory explorer */}
          <div className="border border-slate-200 rounded-xl bg-slate-50/50 min-h-[300px]">
            {renderDriveExplorer()}
          </div>
        </div>
      )}
    </div>
  );
}
