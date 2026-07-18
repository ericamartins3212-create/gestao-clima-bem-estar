import React, { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from "recharts";
import { EvaluationRecord, ActionPlan, UserProfile } from "../types";
import { getTrafficLight, getTrafficLightBgClass } from "../utils/indicators";
import { Users, TrendingUp, Sparkles, ClipboardList, Plus, Check } from "lucide-react";
import { getActionPlans, saveActionPlans } from "../data/mockData";

interface LeaderDashboardProps {
  leader: UserProfile;
  evaluations: EvaluationRecord[];
}

export default function LeaderDashboard({ leader, evaluations }: LeaderDashboardProps) {
  // Filter evaluations belonging only to this leader's sector and leader name
  const teamEvals = evaluations.filter(
    (ev) => ev.lider.toLowerCase() === leader.name.toLowerCase() || ev.setor === leader.setor
  );

  const [plans, setPlans] = useState<ActionPlan[]>(() => 
    getActionPlans().filter((p) => p.lider === leader.name)
  );

  const [newPlanTitle, setNewPlanTitle] = useState("");
  const [newPlanDesc, setNewPlanDesc] = useState("");
  const [showAddPlan, setShowAddPlan] = useState(false);

  // Compute aggregated indicators for the leader's team
  const indicatorsCount = teamEvals.length;
  const aggregatedIndicators: Record<string, number> = {};

  if (indicatorsCount > 0) {
    teamEvals.forEach((evalItem) => {
      Object.entries(evalItem.indicators).forEach(([key, val]) => {
        aggregatedIndicators[key] = (aggregatedIndicators[key] || 0) + val;
      });
    });

    Object.keys(aggregatedIndicators).forEach((key) => {
      aggregatedIndicators[key] = Math.round(aggregatedIndicators[key] / indicatorsCount);
    });
  }

  // Formatting for charts
  const chartData = Object.entries(aggregatedIndicators).map(([name, score]) => ({
    name,
    score,
    light: getTrafficLight(score)
  }));

  const avgOverall = indicatorsCount > 0
    ? Math.round(teamEvals.reduce((acc, ev) => acc + ev.overallScore, 0) / indicatorsCount)
    : 0;

  const overallLight = getTrafficLight(avgOverall);

  // Comments (Anonymized per LGPD specs - no name/email shown to leaders!)
  const teamComments = teamEvals
    .map((ev) => ({
      desconforto: ev.answers.open_desconforto,
      melhorar: ev.answers.open_melhorar,
      liderFeedback: ev.answers.open_lider_feedback,
      date: ev.date
    }))
    .filter((c) => c.desconforto || c.melhorar || c.liderFeedback);

  const handleAddActionPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanTitle.trim() || !newPlanDesc.trim()) return;

    const newPlan: ActionPlan = {
      id: `plan_${Date.now()}`,
      setor: leader.setor,
      lider: leader.name,
      title: newPlanTitle,
      description: newPlanDesc,
      status: "Pendente",
      targetDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days
      createdBy: leader.name,
      createdAt: new Date().toISOString().split('T')[0]
    };

    const allPlans = [...getActionPlans(), newPlan];
    saveActionPlans(allPlans);
    setPlans(allPlans.filter((p) => p.lider === leader.name));

    setNewPlanTitle("");
    setNewPlanDesc("");
    setShowAddPlan(false);
  };

  const togglePlanStatus = (id: string) => {
    const updated = getActionPlans().map((p) => {
      if (p.id === id) {
        return {
          ...p,
          status: p.status === "Concluído" ? "Pendente" as const : "Concluído" as const
        };
      }
      return p;
    });
    saveActionPlans(updated);
    setPlans(updated.filter((p) => p.lider === leader.name));
  };

  return (
    <div className="space-y-6" id="leader_dashboard_view">
      {/* Overview stats header */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase">Avaliações Recebidas</p>
            <div className="flex items-end gap-2 mt-1">
              <span className="text-3xl font-bold text-slate-900">{indicatorsCount}</span>
              <span className="text-xs text-slate-400 mb-1 font-medium">Equipe {leader.setor}</span>
            </div>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full mt-3 overflow-hidden">
            <div className="bg-blue-500 h-1.5 rounded-full" style={{ width: `${Math.min(100, indicatorsCount * 25)}%` }}></div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase">Média Geral do Clima</p>
            <div className="flex items-end gap-2 mt-1">
              <span className={`text-3xl font-bold ${
                avgOverall <= 39 ? "text-red-600" : avgOverall <= 69 ? "text-amber-600" : "text-green-600"
              }`}>{avgOverall}/100</span>
              <span className="text-xs text-slate-400 mb-1">Status: {overallLight}</span>
            </div>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full mt-3 overflow-hidden">
            <div className={`h-1.5 rounded-full ${
              avgOverall <= 39 ? "bg-red-500" : avgOverall <= 69 ? "bg-amber-500" : "bg-green-500"
            }`} style={{ width: `${avgOverall}%` }}></div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase">Planos de Ação Criados</p>
            <div className="flex items-end gap-2 mt-1">
              <span className="text-3xl font-bold text-slate-900">{plans.length}</span>
              <span className="text-xs text-slate-400 mb-1">Melhoria Contínua</span>
            </div>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full mt-3 overflow-hidden">
            <div className="bg-indigo-500 h-1.5 rounded-full" style={{ width: `${Math.min(100, plans.length * 30)}%` }}></div>
          </div>
        </div>
      </div>

      {indicatorsCount === 0 ? (
        <div className="p-12 text-center bg-slate-50 border border-slate-200 rounded-2xl text-slate-500">
          Nenhuma avaliação foi submetida pela sua equipe até o momento.
        </div>
      ) : (
        <>
          {/* Charts section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Perfil de Clima e Fatores de Riscos</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="80%" data={chartData}>
                    <PolarGrid stroke="#cbd5e1" />
                    <PolarAngleAxis dataKey="name" tick={{ fill: '#475569', fontSize: 10 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 9 }} />
                    <Radar name="Média Setorial" dataKey="score" stroke="#1e293b" fill="#1e293b" fillOpacity={0.15} />
                    <Tooltip formatter={(value) => [`${value}/100`, 'Pontuação']} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Pontuação dos Indicadores</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 9 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 9 }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value) => [`${value}/100`]} />
                    <Bar dataKey="score" fill="#475569" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Anonymized Feedback Comments per LGPD Ethics */}
          <div className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-500" />
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Desabafos e Comentários Anônimos da Equipe</h3>
            </div>
            <p className="text-[11px] text-slate-500 italic">
              * Em conformidade rígida com a LGPD, todas as respostas discursivas da equipe são anonimizadas para os gestores, ocultando o autor.
            </p>
            <div className="space-y-3.5 max-h-72 overflow-y-auto pr-2">
              {teamComments.map((comm, idx) => (
                <div key={idx} className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-2">
                  <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono">
                    <span>Relato #{idx + 1}</span>
                    <span>Data: {comm.date}</span>
                  </div>
                  {comm.desconforto && (
                    <div>
                      <span className="text-[10px] font-bold text-slate-600 block">Aspecto Causador de Desconforto:</span>
                      <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">"{comm.desconforto}"</p>
                    </div>
                  )}
                  {comm.melhorar && (
                    <div className="pt-1.5 border-t border-slate-200/50">
                      <span className="text-[10px] font-bold text-slate-600 block">Sugestão de Melhoria:</span>
                      <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">"{comm.melhorar}"</p>
                    </div>
                  )}
                  {comm.liderFeedback && (
                    <div className="pt-1.5 border-t border-slate-200/50">
                      <span className="text-[10px] font-bold text-slate-600 block">Feedback sobre o Líder/Gestão:</span>
                      <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">"{comm.liderFeedback}"</p>
                    </div>
                  )}
                </div>
              ))}
              {teamComments.length === 0 && (
                <p className="text-xs text-slate-400 italic text-center py-4">Nenhum comentário preenchido até o momento.</p>
              )}
            </div>
          </div>

          {/* Leader Action Plans Section */}
          <div className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-5">
            <div className="flex justify-between items-center">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Planos de Ação e Melhoria Contínua</h3>
                <p className="text-xs text-slate-500">Desenvolva iniciativas para conter as ocorrências críticas apontadas pelos indicadores e promover o bem-estar organizacional.</p>
              </div>
              <button
                onClick={() => setShowAddPlan(!showAddPlan)}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-all flex items-center gap-1.5 shadow-sm active:scale-98"
              >
                <Plus className="h-4 w-4" />
                Criar Plano
              </button>
            </div>

            {/* Expandable form to create plans */}
            {showAddPlan && (
              <form onSubmit={handleAddActionPlan} className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-4 animate-fade-in">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Novo Plano de Intervenção</h4>
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-600 uppercase">Título da Ação</label>
                    <input
                      type="text"
                      placeholder="Ex: Treinamento de Alinhamento de Demandas"
                      value={newPlanTitle}
                      onChange={(e) => setNewPlanTitle(e.target.value)}
                      className="w-full p-2.5 border border-slate-200 rounded-lg text-xs bg-white outline-none focus:border-slate-400"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-600 uppercase">Descrição da Ação</label>
                    <textarea
                      placeholder="Descreva detalhadamente as etapas que sua equipe tomará para implementar a melhoria..."
                      value={newPlanDesc}
                      onChange={(e) => setNewPlanDesc(e.target.value)}
                      className="w-full h-24 p-2.5 border border-slate-200 rounded-lg text-xs bg-white outline-none focus:border-slate-400 resize-none"
                      required
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddPlan(false)}
                    className="px-3.5 py-2 bg-white border border-slate-200 text-slate-600 rounded-lg text-xs font-semibold hover:bg-slate-100 transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition-all shadow-sm"
                  >
                    Salvar Plano
                  </button>
                </div>
              </form>
            )}

            {/* List of Plans */}
            <div className="space-y-3">
              {plans.map((plan) => (
                <div key={plan.id} className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex items-start justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-900">{plan.title}</span>
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                        plan.status === "Concluído" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                      }`}>
                        {plan.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{plan.description}</p>
                    <div className="text-[10px] text-slate-400 font-mono flex gap-4">
                      <span>Criado em: {plan.createdAt}</span>
                      <span>Prazo de conclusão: {plan.targetDate}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => togglePlanStatus(plan.id)}
                    className={`p-2 rounded-lg border transition-all ${
                      plan.status === "Concluído"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-600 hover:bg-emerald-100"
                        : "bg-white border-slate-200 text-slate-400 hover:bg-slate-50"
                    }`}
                    title={plan.status === "Concluído" ? "Marcar como Pendente" : "Marcar como Concluído"}
                  >
                    <Check className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {plans.length === 0 && (
                <p className="text-xs text-slate-400 italic text-center py-4">Nenhum plano de ação registrado ainda.</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
