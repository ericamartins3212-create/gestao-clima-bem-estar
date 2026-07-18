import React, { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend } from "recharts";
import { EvaluationRecord, AccessLog, EmailLog, UserProfile, Role, TrafficLight, AlertOccurrence } from "../types";
import { getTrafficLight, getTrafficLightColorClass, getTrafficLightBgClass } from "../utils/indicators";
import { getAccessLogs, getEmailLogs, getActionPlans } from "../data/mockData";
import { ShieldAlert, Users, MailCheck, ShieldCheck, History, Eye, CheckCircle2, ChevronRight, MessageSquare, AlertOctagon, Calendar, Filter, AlertTriangle, RefreshCw, BarChart4, TrendingDown } from "lucide-react";
import { generateClimaPdf } from "../utils/pdfGenerator";

interface HRDashboardProps {
  user: UserProfile;
  evaluations: EvaluationRecord[];
  onAddAccessLog: (action: string, details: string) => void;
}

export default function HRDashboard({ user, evaluations, onAddAccessLog }: HRDashboardProps) {
  const [activeSubTab, setActiveSubTab] = useState<"overview" | "alerts" | "logs">("overview");
  
  // Date filtering state
  const [selectedMonth, setSelectedMonth] = useState<string>("Todos");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  // States for exclusive individual view (LGPD protected)
  const [selectedRecord, setSelectedRecord] = useState<EvaluationRecord | null>(null);

  // Load audit lists
  const [accessLogs, setAccessLogs] = useState<AccessLog[]>(() => getAccessLogs());
  const [emailLogs, setEmailLogs] = useState<EmailLog[]>(() => getEmailLogs());

  // Dynamically extract unique months in YYYY-MM format from all raw evaluations for the dropdown selection
  const availableMonths = Array.from(
    new Set(
      evaluations.map((ev) => ev.date.substring(0, 7))
    )
  ).sort().reverse(); // Show most recent months first

  const formatMonthYear = (ym: string) => {
    const [year, month] = ym.split("-");
    const monthNames: Record<string, string> = {
      "01": "Janeiro", "02": "Fevereiro", "03": "Março", "04": "Abril",
      "05": "Maio", "06": "Junho", "07": "Julho", "08": "Agosto",
      "09": "Setembro", "10": "Outubro", "11": "Novembro", "12": "Dezembro"
    };
    return `${monthNames[month] || month} de ${year}`;
  };

  const handleMonthChange = (monthVal: string) => {
    setSelectedMonth(monthVal);
    if (monthVal === "Todos") {
      setStartDate("");
      setEndDate("");
    } else {
      setStartDate(`${monthVal}-01`);
      setEndDate(`${monthVal}-31`); // 31 covers end of month safely for simple date string comparison
    }
  };

  const resetFilters = () => {
    setSelectedMonth("Todos");
    setStartDate("");
    setEndDate("");
  };

  // Dynamically apply date filters to raw evaluations
  const filteredEvaluations = evaluations.filter((ev) => {
    if (startDate && ev.date < startDate) return false;
    if (endDate && ev.date > endDate) return false;
    return true;
  });

  // Aggregate evaluations by sector
  const sectorsList = Array.from(new Set(evaluations.map((ev) => ev.setor)));
  const sectorAverages = sectorsList.map((sec) => {
    const secEvals = filteredEvaluations.filter((e) => e.setor === sec);
    const avg = secEvals.length > 0 
      ? Math.round(secEvals.reduce((acc, curr) => acc + curr.overallScore, 0) / secEvals.length)
      : 0;
    return { name: sec, score: avg, count: secEvals.length };
  });

  // Sort sectors by average score for critical rankings
  const rankedSectors = [...sectorAverages]
    .filter(s => s.count > 0)
    .sort((a, b) => a.score - b.score);

  // Aggregate evaluations by leader
  const leadersList = Array.from(new Set(evaluations.map((ev) => ev.lider)));
  const leaderAverages = leadersList.map((lead) => {
    const leadEvals = filteredEvaluations.filter((e) => e.lider === lead);
    const avg = leadEvals.length > 0
      ? Math.round(leadEvals.reduce((acc, curr) => acc + curr.overallScore, 0) / leadEvals.length)
      : 0;
    return { name: lead, score: avg, count: leadEvals.length };
  });

  // Sort leaders by score for best leaders ranking
  const bestLeaders = [...leaderAverages]
    .filter(l => l.count > 0)
    .sort((a, b) => b.score - a.score);

  // Filter evaluations that have active alerts or requested HR
  const criticalRecords = filteredEvaluations.filter((ev) => ev.alertsTriggered.length > 0 || ev.answers.obj_deseja_rh);

  // Competency indicators
  const competencyKeys = [
    "Comunicação",
    "Organização",
    "Gestão",
    "Respeito",
    "Relacionamento",
    "Segurança Psicológica",
    "Sobrecarga",
    "Estresse",
    "Saúde Mental",
    "Assédio",
    "Engajamento",
    "Autonomia"
  ];

  const competencyScores = competencyKeys.map((key) => {
    const validEvals = filteredEvaluations.filter((e) => e.indicators[key] !== undefined);
    const avg = validEvals.length > 0 
      ? Math.round(validEvals.reduce((acc, curr) => acc + curr.indicators[key], 0) / validEvals.length)
      : 0;
    return { name: key, score: avg, count: validEvals.length };
  });

  // Map sector critical factors dynamically (find the lowest scoring indicators in each sector)
  const sectorCriticalFactors = sectorsList.map((sec) => {
    const secEvals = filteredEvaluations.filter((e) => e.setor === sec);
    if (secEvals.length === 0) {
      return { name: sec, overallScore: 0, count: 0, criticalFactors: [] };
    }
    const sectorAvgOverall = Math.round(secEvals.reduce((acc, curr) => acc + curr.overallScore, 0) / secEvals.length);

    const compsWithScores = competencyKeys.map((compKey) => {
      const totalCompScore = secEvals.reduce((acc, curr) => acc + (curr.indicators[compKey] ?? 0), 0);
      const avgCompScore = Math.round(totalCompScore / secEvals.length);
      return { comp: compKey, score: avgCompScore };
    });

    const sortedComps = [...compsWithScores].sort((a, b) => a.score - b.score);
    const criticalFactors = sortedComps.slice(0, 2); // Extract top 2 critical factors

    return {
      name: sec,
      overallScore: sectorAvgOverall,
      count: secEvals.length,
      criticalFactors
    };
  });

  // Compute dynamic overall climate index based on active filters
  const dynamicOverallScore = filteredEvaluations.length > 0
    ? Number((filteredEvaluations.reduce((acc, curr) => acc + curr.overallScore, 0) / filteredEvaluations.length).toFixed(1))
    : 0.0;

  // Monthly historical evolution
  const monthlyData = [
    { name: "Março 2026", "Tecnologia": 82, "Produção": 68, "Logística": 72, "Média Geral": 74 },
    { name: "Abril 2026", "Tecnologia": 84, "Produção": 65, "Logística": 70, "Média Geral": 73 },
    { name: "Maio 2026", "Tecnologia": 85, "Produção": 64, "Logística": 74, "Média Geral": 74 },
    { name: "Junho 2026", "Tecnologia": 83, "Produção": 61, "Logística": 71, "Média Geral": 71 },
    { name: "Julho 2026", "Tecnologia": 86, "Produção": 59, "Logística": 72, "Média Geral": 72 }
  ];

  const handleViewIndividualDetails = (rec: EvaluationRecord) => {
    setSelectedRecord(rec);
    onAddAccessLog(
      "Visualização de Resposta Individual",
      `Acesso detalhado exclusivo de RH às respostas de ${rec.userName} (${rec.matricula}). Motivo: Análise de relatório de clima e bem-estar.`
    );
    setTimeout(() => {
      setAccessLogs(getAccessLogs());
    }, 100);
  };

  return (
    <div className="space-y-6" id="hr_dashboard_view">
      {/* Tab Switcher */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveSubTab("overview")}
          className={`px-5 py-3.5 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 ${
            activeSubTab === "overview"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users className="h-4 w-4" />
          Visão Geral & Indicadores
        </button>

        <button
          onClick={() => setActiveSubTab("alerts")}
          className={`px-5 py-3.5 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 relative ${
            activeSubTab === "alerts"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <ShieldAlert className="h-4 w-4 text-red-500" />
          Ocorrências e Alertas
          {criticalRecords.length > 0 && (
            <span className="absolute top-2 right-1 h-2 w-2 rounded-full bg-red-500 animate-ping" />
          )}
        </button>

        <button
          onClick={() => setActiveSubTab("logs")}
          className={`px-5 py-3.5 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 ${
            activeSubTab === "logs"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <History className="h-4 w-4" />
          Logs de Auditoria & E-mails
        </button>
      </div>

      {/* SUB TAB 1: OVERVIEW & COMPARATIVE */}
      {activeSubTab === "overview" && (
        <div className="space-y-6 animate-fade-in">
          
          {/* Controls and filters bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-slate-800">
              <Filter className="h-4 w-4 text-slate-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider">Filtros de Período e Mês de Referência</h3>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Mês de Referência</label>
                <select
                  value={selectedMonth}
                  onChange={(e) => handleMonthChange(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium p-2 focus:ring-1 focus:ring-slate-900 focus:outline-none"
                >
                  <option value="Todos">Mostrar Todos os Meses</option>
                  {availableMonths.map((m) => (
                    <option key={m} value={m}>{formatMonthYear(m)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">De (Data Inicial)</label>
                <div className="relative">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setSelectedMonth("Todos");
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium p-2 pr-8 focus:ring-1 focus:ring-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Até (Data Final)</label>
                <div className="relative">
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setSelectedMonth("Todos");
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium p-2 pr-8 focus:ring-1 focus:ring-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={resetFilters}
                  disabled={!startDate && !endDate && selectedMonth === "Todos"}
                  className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 disabled:opacity-50 disabled:hover:bg-slate-100 p-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 border border-slate-200 shadow-sm"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Limpar
                </button>
              </div>
            </div>

            {filteredEvaluations.length === 0 && (
              <p className="text-amber-600 text-[10px] font-semibold bg-amber-50 p-2 rounded-lg border border-amber-100">
                ⚠️ Nenhum questionário encontrado no período selecionado. Os dados abaixo estão zerados ou use datas mais abrangentes.
              </p>
            )}
          </div>

          {/* Top statistics */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase">Taxa de Resposta</p>
                <div className="flex items-end gap-2 mt-1">
                  <span className="text-3xl font-bold text-slate-900">
                    {Math.round((filteredEvaluations.length / 15) * 100)}%
                  </span>
                  <span className="text-xs text-slate-400 mb-1 font-medium">
                    {filteredEvaluations.length}/15 Colab.
                  </span>
                </div>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full mt-3 overflow-hidden">
                <div className="bg-blue-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${Math.min(100, Math.round((filteredEvaluations.length / 15) * 100))}%` }}></div>
              </div>
            </div>

            <div className={`bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between ${criticalRecords.length > 0 ? "ring-2 ring-red-500/20" : ""}`}>
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase">Alertas Críticos (Assédio)</p>
                <div className="flex items-end gap-2 mt-1">
                  <span className={`text-3xl font-bold ${criticalRecords.length > 0 ? "text-red-600" : "text-slate-900"}`}>
                    {String(criticalRecords.length).padStart(2, "0")}
                  </span>
                  {criticalRecords.length > 0 && (
                    <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded ml-1 mb-1 font-bold uppercase tracking-tight">
                      Ação Requerida
                    </span>
                  )}
                </div>
              </div>
              <div className="flex gap-1 mt-3">
                <div className={`h-1.5 w-full rounded-full ${criticalRecords.length > 0 ? "bg-red-500" : "bg-slate-200"}`}></div>
                <div className={`h-1.5 w-full rounded-full ${criticalRecords.length > 1 ? "bg-red-500" : "bg-slate-200"}`}></div>
                <div className={`h-1.5 w-full rounded-full ${criticalRecords.length > 2 ? "bg-red-500" : "bg-slate-200"}`}></div>
                <div className="h-1.5 w-full bg-slate-200 rounded-full"></div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase">Índice de Clima Geral</p>
                <div className="flex items-end gap-2 mt-1">
                  <span className={`text-3xl font-bold ${dynamicOverallScore >= 70 ? "text-green-600" : dynamicOverallScore >= 40 ? "text-amber-500" : "text-red-500"}`}>
                    {dynamicOverallScore}
                  </span>
                  <span className="text-xs text-green-500 mb-1 font-medium">↑ Ativo</span>
                </div>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full mt-3 overflow-hidden">
                <div className={`h-1.5 rounded-full ${dynamicOverallScore >= 70 ? "bg-green-500" : dynamicOverallScore >= 40 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${dynamicOverallScore}%` }} />
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase">Solicitações de RH</p>
                <div className="flex items-end gap-2 mt-1">
                  <span className="text-3xl font-bold text-indigo-600">
                    {String(filteredEvaluations.filter((e) => e.answers.obj_deseja_rh).length).padStart(2, "0")}
                  </span>
                  <span className="text-xs text-slate-400 mb-1">Contato Sigiloso</span>
                </div>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full mt-3 overflow-hidden">
                <div className="bg-indigo-500 h-1.5 rounded-full" style={{ width: `${Math.max(20, filteredEvaluations.filter((e) => e.answers.obj_deseja_rh).length * 20)}%` }} />
              </div>
            </div>
          </div>

          {/* NEW SECTION: Indicators by Competency */}
          <div className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <BarChart4 className="h-4 w-4 text-indigo-600" />
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Indicadores de Clima por Competência</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {competencyScores.map((comp) => {
                const light = getTrafficLight(comp.score);
                const lightClass = getTrafficLightColorClass(light);
                
                return (
                  <div key={comp.name} className="p-3.5 rounded-xl border border-slate-100 bg-slate-50 space-y-2 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <span className="text-xs font-extrabold text-slate-700 leading-tight">{comp.name}</span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border capitalize ${lightClass}`}>
                          {light.toLowerCase()}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1 mt-1.5">
                        <span className="text-lg font-black text-slate-900">{comp.score}</span>
                        <span className="text-[10px] text-slate-400">/100</span>
                      </div>
                    </div>

                    <div className="w-full bg-slate-200 h-1 rounded-full overflow-hidden mt-1">
                      <div 
                        className={`h-1 rounded-full ${comp.score >= 70 ? "bg-emerald-500" : comp.score >= 40 ? "bg-amber-500" : "bg-red-500"}`}
                        style={{ width: `${comp.score}%` }} 
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* NEW SECTION: Critical Factors by Sector */}
          <div className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500 animate-pulse" />
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Fatores Mais Críticos por Setor</h3>
                <p className="text-[10px] text-slate-400">Mapeamento dinâmico dos menores indicadores de competência em cada setor</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sectorCriticalFactors.map((sec) => {
                if (sec.count === 0) {
                  return (
                    <div key={sec.name} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 border-dashed flex flex-col items-center justify-center text-center py-6">
                      <span className="text-xs font-extrabold text-slate-400 block">{sec.name}</span>
                      <span className="text-[9px] text-slate-400 block mt-1">Sem respostas no período</span>
                    </div>
                  );
                }

                return (
                  <div key={sec.name} className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 shadow-xs hover:border-slate-300 transition-all">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="text-xs font-extrabold text-slate-900">{sec.name}</h4>
                        <span className="text-[9px] text-slate-400 block mt-0.5">{sec.count} colaboradores respondentes</span>
                      </div>
                      <span className={`text-xs font-black px-2 py-0.5 rounded-lg border ${getTrafficLightColorClass(getTrafficLight(sec.overallScore))}`}>
                        {sec.overallScore}/100
                      </span>
                    </div>

                    <div className="border-t border-slate-100 pt-2.5 space-y-2">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">2 Maiores Vulnerabilidades:</span>
                      
                      <div className="space-y-1.5">
                        {sec.criticalFactors.map((fact: any) => {
                          const factLight = getTrafficLight(fact.score);
                          const isCritical = fact.score < 40;
                          return (
                            <div key={fact.comp} className="flex items-center justify-between p-1.5 bg-slate-50 rounded-lg border border-slate-100 text-[11px]">
                              <span className="font-medium text-slate-700 flex items-center gap-1.5">
                                <span className={`h-1.5 w-1.5 rounded-full ${isCritical ? "bg-red-500" : "bg-amber-500"}`} />
                                {fact.comp}
                              </span>
                              <span className={`font-bold ${isCritical ? "text-red-600" : "text-amber-600"}`}>
                                {fact.score}/100
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Charts section: comparative sectors */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sector Averages chart */}
            <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Média de Clima por Setor</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sectorAverages} layout="vertical" margin={{ left: 10, right: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                    <XAxis type="number" domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 9 }} />
                    <YAxis type="category" dataKey="name" tick={{ fill: '#475569', fontSize: 9 }} width={80} />
                    <Tooltip formatter={(value) => [`${value}/100`]} />
                    <Bar dataKey="score" fill="#334155" radius={[0, 4, 4, 0]} barSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Historical monthly trends */}
            <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Evolução Mensal do Clima e Bem-Estar</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyData} margin={{ left: -20, right: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 9 }} />
                    <YAxis domain={[40, 100]} tick={{ fill: '#94a3b8', fontSize: 9 }} />
                    <Tooltip formatter={(value) => [`${value}/100`]} />
                    <Legend tick={{ fontSize: 9 }} />
                    <Line type="monotone" dataKey="Tecnologia" stroke="#64748b" strokeWidth={1.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Produção" stroke="#ef4444" strokeWidth={2} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="Média Geral" stroke="#0f172a" strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Leader comparisons & sector critiques */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Best Leaders */}
            <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-sm space-y-4">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Ranking dos Melhores Líderes</h3>
                <p className="text-[10px] text-slate-400">Melhores pontuações médias de clima, liderança e gestão</p>
              </div>
              <div className="space-y-2.5">
                {bestLeaders.slice(0, 5).map((l, idx) => (
                  <div key={l.name} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-slate-400">#{idx + 1}</span>
                      <div>
                        <span className="text-xs font-bold text-slate-800">{l.name}</span>
                        <span className="text-[9px] text-slate-400 block">{l.count} colaboradores responderam</span>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-lg">
                      {l.score}/100
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Critical sectors */}
            <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-sm space-y-4">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Ranking dos Setores Críticos</h3>
                <p className="text-[10px] text-slate-400">Setores prioritários que necessitam de intervenção SESMT/RH</p>
              </div>
              <div className="space-y-2.5">
                {rankedSectors.slice(0, 5).map((s, idx) => {
                  const light = getTrafficLight(s.score);
                  return (
                    <div key={s.name} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-slate-400">#{idx + 1}</span>
                        <div>
                          <span className="text-xs font-bold text-slate-800">{s.name}</span>
                          <span className="text-[9px] text-slate-400 block">{s.count} colaboradores mapeados</span>
                        </div>
                      </div>
                      <span className={`text-xs font-bold border px-2.5 py-1 rounded-lg ${getTrafficLightColorClass(light)}`}>
                        {s.score}/100
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB TAB 2: OCCURRENCES & ALERTS */}
      {activeSubTab === "alerts" && (
        <div className="space-y-6 animate-fade-in" id="alerts_subtab_view">
          <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl flex gap-3 text-amber-800 text-xs">
            <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Painel de Acompanhamento Ético de SESMT / LGPD</p>
              <p className="leading-relaxed mt-0.5">
                Este painel lista colaboradores que sinalizaram situações de violação grave de respeito, agressões ou que solicitaram contato sigiloso com o RH.
              </p>
              <p className="font-bold text-amber-900 mt-1 uppercase text-[10px]">
                ⚠️ ACESSO EXCLUSIVO: SOMENTE MEMBROS DO RH/SESMT PODEM VISUALIZAR ESTES DADOS. OS LOGS DE ACESSO SÃO PERMANENTES.
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Ocorrências Ativas</h3>
            </div>

            <div className="divide-y divide-slate-200">
              {criticalRecords.map((rec) => (
                <div key={rec.id} className="p-5 hover:bg-slate-50 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-xs font-extrabold text-slate-900">{rec.userName}</span>
                      <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">{rec.matricula}</span>
                      <span className="text-xs text-slate-500 font-medium">({rec.cargo} - {rec.setor})</span>
                      {rec.answers.obj_deseja_rh && (
                        <span className="text-[9px] font-bold text-white bg-indigo-600 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                          <MessageSquare className="h-3 w-3" />
                          Conversar com RH
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Alertas Ativos:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {rec.alertsTriggered.map((alt, idx) => (
                          <span key={idx} className="text-[9px] font-semibold text-red-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-md flex items-center gap-1">
                            <AlertOctagon className="h-3 w-3" />
                            {alt}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleViewIndividualDetails(rec)}
                      className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition-all flex items-center gap-1.5 shadow-sm active:scale-98"
                    >
                      <Eye className="h-4 w-4" />
                      Visualizar Respostas
                    </button>
                    <button
                      onClick={() => generateClimaPdf(rec)}
                      className="px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-100 transition-all shadow-sm active:scale-98"
                    >
                      Baixar PDF
                    </button>
                  </div>
                </div>
              ))}
              {criticalRecords.length === 0 && (
                <div className="p-8 text-center text-slate-400 text-xs italic">Nenhum alerta crítico ativo no momento.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB TAB 3: SYSTEM AUDIT LOGS */}
      {activeSubTab === "logs" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-in" id="audit_subtab_view">
          {/* Email notifications log */}
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-sm space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <MailCheck className="h-5 w-5 text-indigo-500" />
                Histórico de Alertas de E-mail do RH
              </h3>
              <span className="text-[10px] font-mono text-slate-400">Disparos Automatizados</span>
            </div>

            <div className="space-y-3.5 max-h-[480px] overflow-y-auto pr-2">
              {emailLogs.map((mail) => (
                <div key={mail.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono">
                    <span>Para: {mail.to}</span>
                    <span>{new Date(mail.timestamp).toLocaleString("pt-BR")}</span>
                  </div>
                  <h4 className="text-xs font-bold text-red-700">{mail.subject}</h4>
                  <p className="text-[11px] text-slate-600 leading-relaxed font-mono whitespace-pre-wrap p-2.5 bg-white border border-slate-100 rounded-lg">{mail.body}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Audit trail access logs */}
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-sm space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-500" />
                Trilha de Auditoria - Logs de Acesso
              </h3>
              <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">LGPD Compliance</span>
            </div>

            <div className="space-y-3 max-h-[480px] overflow-y-auto pr-2">
              {accessLogs.map((log) => (
                <div key={log.id} className="p-3 bg-slate-50 hover:bg-slate-100/50 transition-all rounded-lg border border-slate-100 flex items-start gap-3">
                  <div className="p-1.5 bg-slate-200 rounded-md text-slate-600 font-bold text-[9px] shrink-0 mt-0.5 font-mono">
                    LOG
                  </div>
                  <div className="space-y-1 flex-1">
                    <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                      <span>IP: {log.ip}</span>
                      <span>{new Date(log.timestamp).toLocaleString("pt-BR")}</span>
                    </div>
                    <p className="text-xs text-slate-700">
                      <strong>{log.userName}</strong> ({log.role}): <span className="text-slate-600">{log.action}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 leading-relaxed italic">"{log.details}"</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* INDIVIDUAL MODAL: LGPD Protected Details */}
      {selectedRecord && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" id="individual_report_modal">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-8 space-y-6">
            <div className="flex justify-between items-start pb-4 border-b border-slate-200">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest block">Relatório de Clima, Liderança e LGPD</span>
                <h3 className="text-lg font-extrabold text-slate-900">{selectedRecord.userName}</h3>
                <p className="text-xs text-slate-500">{selectedRecord.cargo} — Setor: {selectedRecord.setor} — Gestor: {selectedRecord.lider}</p>
              </div>
              <button
                onClick={() => setSelectedRecord(null)}
                className="p-2 text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all"
              >
                ✕ Fechar
              </button>
            </div>

            {/* Answers Blocks Display */}
            <div className="space-y-6">
              {/* Block 6 Objectives */}
              <div className="space-y-2.5 p-4 bg-red-50 border border-red-200 rounded-xl">
                <h4 className="text-xs font-bold text-red-700 uppercase tracking-wider">Perguntas Objetivas de Violência e Assédio (Bloco 6)</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-red-100">
                    <span className="text-slate-600">Sofreu assédio moral?</span>
                    <span className="font-bold text-red-700">{selectedRecord.answers.obj_assedio_moral_sofreu ? "Sim 🚨" : "Não"}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-red-100">
                    <span className="text-slate-600">Presenciou assédio moral?</span>
                    <span className="font-bold text-slate-800">{selectedRecord.answers.obj_assedio_moral_presenciou ? "Sim" : "Não"}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-red-100">
                    <span className="text-slate-600">Sofreu assédio sexual?</span>
                    <span className="font-bold text-red-700">{selectedRecord.answers.obj_assedio_sexual_sofreu ? "Sim 🚨" : "Não"}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-red-100">
                    <span className="text-slate-600">Presenciou assédio sexual?</span>
                    <span className="font-bold text-slate-800">{selectedRecord.answers.obj_assedio_sexual_presenciou ? "Sim" : "Não"}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-red-100">
                    <span className="text-slate-600">Sofreu discriminação?</span>
                    <span className="font-bold text-red-700">{selectedRecord.answers.obj_discriminacao ? "Sim 🚨" : "Não"}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-red-100">
                    <span className="text-slate-600">Sofreu ameaça?</span>
                    <span className="font-bold text-red-700">{selectedRecord.answers.obj_ameaca ? "Sim 🚨" : "Não"}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-red-100">
                    <span className="text-slate-600">Sofreu agressão verbal?</span>
                    <span className="font-bold text-red-700">{selectedRecord.answers.obj_agressao_verbal ? "Sim 🚨" : "Não"}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-red-100">
                    <span className="text-slate-600">Sofreu agressão física?</span>
                    <span className="font-bold text-red-700">{selectedRecord.answers.obj_agressao_fisica ? "Sim 🚨" : "Não"}</span>
                  </div>
                  <div className="flex justify-between py-1 md:col-span-2">
                    <span className="text-slate-600">Deseja conversar com o RH em caráter de urgência?</span>
                    <span className="font-bold text-indigo-700 uppercase bg-indigo-50 px-2.5 rounded border border-indigo-200">{selectedRecord.answers.obj_deseja_rh ? "Sim (URGENTE) 🚨" : "Não"}</span>
                  </div>
                </div>
              </div>

              {/* Block 7 Open Comments */}
              <div className="space-y-4 p-5 bg-slate-50 border border-slate-200 rounded-xl">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Questões Discursivas de Punho Próprio (Bloco 7)</h4>
                <div className="space-y-3.5">
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 block">O que causa mais desconforto?</span>
                    <p className="text-xs text-slate-800 font-medium leading-relaxed mt-0.5">"{selectedRecord.answers.open_desconforto || "Nenhum relato preenchido."}"</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 block">O que poderia melhorar?</span>
                    <p className="text-xs text-slate-800 font-medium leading-relaxed mt-0.5">"{selectedRecord.answers.open_melhorar || "Nenhuma sugestão preenchida."}"</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 block">Quem é o seu Líder e o que acha dele?</span>
                    <p className="text-xs text-slate-800 font-medium leading-relaxed mt-0.5">"{selectedRecord.answers.open_lider_feedback || "Nenhum feedback preenchido."}"</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 block">Possui segundo trabalho ou atividade informal?</span>
                    <p className="text-xs text-slate-800 font-medium leading-relaxed mt-0.5">"{selectedRecord.answers.open_segundo_trabalho || "Não preenchido."}"</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 block">Registro de ocorrência:</span>
                    <p className="text-xs text-slate-800 font-medium leading-relaxed mt-0.5">"{selectedRecord.answers.open_ocorrencia || "Nenhuma ocorrência relatada."}"</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 block">Outras observações:</span>
                    <p className="text-xs text-slate-800 font-medium leading-relaxed mt-0.5">"{selectedRecord.answers.open_observacoes || "Nenhuma observação adicional."}"</p>
                  </div>
                </div>
              </div>

              {/* Signature details */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="space-y-1.5 text-xs">
                  <span className="text-[10px] font-bold text-emerald-600 block">ASSINATURA DIGITAL VALIDADA</span>
                  <p className="text-slate-700"><strong>Nome:</strong> {selectedRecord.signature.nomeCompleto}</p>
                  <p className="text-slate-700"><strong>CPF:</strong> {selectedRecord.signature.cpf}</p>
                  <p className="text-slate-700"><strong>Timestamp de Assinatura:</strong> {selectedRecord.signature.timestamp}</p>
                  {selectedRecord.signature.geolocation && (
                    <p className="text-slate-500 text-[11px]">
                      <strong>Geo IP:</strong> Lat {selectedRecord.signature.geolocation.latitude.toFixed(5)}, Long {selectedRecord.signature.geolocation.longitude.toFixed(5)}
                    </p>
                  )}
                </div>

                <div className="border border-slate-200 p-2.5 bg-white rounded-lg">
                  <img
                    src={selectedRecord.signature.signaturePng}
                    alt="Digital Signature"
                    className="max-h-20 object-contain block"
                  />
                  <span className="text-[9px] font-mono text-slate-400 block text-center mt-1 uppercase">Assinatura Digital Ocupacional</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                onClick={() => {
                  generateClimaPdf(selectedRecord);
                }}
                className="px-5 py-2.5 bg-slate-900 text-white hover:bg-slate-800 rounded-xl text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5"
              >
                Gerar Laudo PDF Oficial
              </button>
              <button
                onClick={() => setSelectedRecord(null)}
                className="px-4 py-2.5 bg-slate-100 text-slate-600 hover:bg-slate-200 rounded-xl text-xs font-semibold transition-all"
              >
                Fechar Painel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
