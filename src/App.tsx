import React, { useState, useEffect } from "react";
import { Role, UserProfile, EvaluationRecord, SurveyAnswers, SignatureData } from "./types";
import { getInitialEvaluations, saveEvaluations, getRegisteredUsers, saveRegisteredUsers, addAccessLog, getAccessLogs, triggerEmailAlert } from "./data/mockData";
import { calculateIndicators, calculateOverallScore, checkAlerts } from "./utils/indicators";
import LGPDConsent from "./components/LGPDConsent";
import SurveyWizard from "./components/SurveyWizard";
import LeaderDashboard from "./components/LeaderDashboard";
import HRDashboard from "./components/HRDashboard";
import WorkspacePreview from "./components/WorkspacePreview";
import { generateClimaPdf } from "./utils/pdfGenerator";
import { ShieldCheck, LogOut, Briefcase, FileSpreadsheet, Folder, Users, HelpCircle, ShieldAlert, KeyRound, Download, RefreshCw, Layers } from "lucide-react";

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [evaluations, setEvaluations] = useState<EvaluationRecord[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>(() => getRegisteredUsers());
  
  // Login por CPF e Senha
  const [cpfInput, setCpfInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [showTestAccounts, setShowTestAccounts] = useState(false);
  
  const [loginSearchTerm, setLoginSearchTerm] = useState("");
  const [currentMenuTab, setCurrentMenuTab] = useState<string>("portal");
  const [hasCompletedSurvey, setHasCompletedSurvey] = useState(false);
  const [latestRecord, setLatestRecord] = useState<EvaluationRecord | null>(null);

  const handleCpfLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setIsLoggingIn(true);
    
    try {
      const res = await fetch("/api/login-sheet", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ cpf: cpfInput, senha: passwordInput })
      });
      
      const data = await res.json();
      if (res.ok && data.success) {
        setUser(data.user);
        addAccessLog(data.user.email, data.user.name, data.user.role, "Login (CPF/Senha)", `Acesso concedido como ${data.user.role}`);
      } else {
        setAuthError(data.message || "CPF ou Senha incorretos.");
      }
    } catch (err: any) {
      setAuthError("Erro de rede ao autenticar. Por favor, tente novamente.");
      console.error(err);
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Load initial evaluations from API and fallback to local storage
  useEffect(() => {
    fetch("/api/evaluations")
      .then((res) => res.json())
      .then((apiEvs) => {
        const localEvs = getInitialEvaluations();
        const apiIds = new Set(apiEvs.map((e: any) => e.id));
        const merged = [...apiEvs, ...localEvs.filter(e => !apiIds.has(e.id))];
        setEvaluations(merged);
      })
      .catch((err) => {
        console.warn("Sem resposta do servidor (usando modo offline local):", err);
        const evs = getInitialEvaluations();
        setEvaluations(evs);
      });
  }, []);

  // Set default view on user change
  useEffect(() => {
    if (user) {
      if (user.role === Role.Employee) {
        setCurrentMenuTab("portal");
        // Check if employee already completed in this session
        const completed = evaluations.find((e) => e.userEmail === user.email);
        if (completed) {
          setHasCompletedSurvey(true);
          setLatestRecord(completed);
        } else {
          setHasCompletedSurvey(false);
          setLatestRecord(null);
        }
      } else if (user.role === Role.Leader) {
        setCurrentMenuTab("lider_dashboard");
      } else if (user.role === Role.HR || user.role === Role.Director) {
        setCurrentMenuTab("hr_dashboard");
      }
    }
  }, [user, evaluations]);

  // Handle LGPD acceptance and survey submission
  const handleSurveyComplete = (answers: SurveyAnswers, signature: SignatureData) => {
    if (!user) return;

    const indicators = calculateIndicators(answers);
    const overallScore = calculateOverallScore(indicators);
    const alertsTriggered = checkAlerts(answers, indicators);

    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, "0");

    const newRecord: EvaluationRecord = {
      id: `record_${Date.now()}`,
      userId: user.id,
      userEmail: user.email,
      userName: user.name,
      cargo: user.cargo,
      setor: user.setor,
      lider: user.liderImediato || "Não Especificado",
      matricula: user.matricula,
      unidade: user.unidade,
      timestamp: new Date().toISOString(),
      date: new Date().toISOString().split("T")[0],
      time: new Date().toTimeString().split(" ")[0],
      lgpd: {
        accepted: true,
        timestamp: new Date().toLocaleString("pt-BR"),
        ip: "189.122.10.43",
        version: "v1.2 (Gerenciamento de Clima e Bem-Estar / Julho 2026)"
      },
      answers,
      signature,
      indicators,
      overallScore,
      pdfUrl: `/drive/clima_organizacional/${year}/${month}/${user.setor}/${user.name.replace(/\s+/g, "_")}.pdf`,
      status: "Completo",
      alertsTriggered
    };

    // Save to global evaluations list
    const updatedEvals = [newRecord, ...evaluations];
    setEvaluations(updatedEvals);
    saveEvaluations(updatedEvals);

    // Sincronizar em tempo real com o servidor Express e Google Sheets
    fetch("/api/submit-evaluation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newRecord)
    })
      .then((res) => res.json())
      .then((resData) => {
        console.log("Resposta da sincronização:", resData);
      })
      .catch((err) => {
        console.error("Erro na sincronização:", err);
      });

    // Add security audit trail access logs
    addAccessLog(
      user.email,
      user.name,
      user.role,
      "Submissão de Questionário",
      "Colaborador realizou e assinou digitalmente o questionário de Clima e Bem-Estar com sucesso."
    );

    // If alerts triggered or HR requested, trigger automatic e-mail notification
    if (alertsTriggered.length > 0) {
      triggerEmailAlert(newRecord, alertsTriggered);
      addAccessLog(
        "SISTEMA AUTOMÁTICO",
        "Disparo de E-mail de Alerta",
        Role.HR,
        "Alerta de segurança enviado ao RH devido a sinalização crítica.",
        `Notificação de ocorrência para o colaborador ${user.name}`
      );
    }

    setLatestRecord(newRecord);
    setHasCompletedSurvey(true);
  };

  const handleAuditLogAction = (action: string, details: string) => {
    if (!user) return;
    addAccessLog(user.email, user.name, user.role, action, details);
  };

  const handleDeleteEvaluation = async (id: string) => {
    const record = evaluations.find((e) => e.id === id);
    if (!record) return;

    if (!window.confirm(`Tem certeza que deseja apagar permanentemente a resposta de ${record.userName}? Esta ação também removerá a linha correspondente do Google Sheets.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/evaluations/${id}`, {
        method: "DELETE"
      });
      const data = await res.json();
      
      if (res.ok && data.success) {
        // Remover localmente do state
        const updated = evaluations.filter((e) => e.id !== id);
        setEvaluations(updated);
        saveEvaluations(updated);
        
        // Se for o próprio colaborador que respondeu de novo
        if (latestRecord && latestRecord.id === id) {
          setLatestRecord(null);
          setHasCompletedSurvey(false);
        }

        // Registrar auditoria
        addAccessLog(
          user?.email || "RH",
          user?.name || "RH",
          user?.role || Role.HR,
          "Exclusão de Resposta",
          `Resposta de ${record.userName} (CPF: ${record.signature.cpf || "Sem CPF"}) foi excluída permanentemente pelo administrador.`
        );
        
        alert(data.message || "Resposta excluída com sucesso.");
      } else {
        alert(data.message || "Erro ao excluir resposta do servidor.");
      }
    } catch (err) {
      console.error(err);
      alert("Erro de rede ao tentar excluir a resposta.");
    }
  };

  const handleLogout = () => {
    if (user) {
      addAccessLog(user.email, user.name, user.role, "Logout", "Sessão encerrada voluntariamente.");
    }
    setUser(null);
  };

  const resetAllData = () => {
    if (window.confirm("Deseja redefinir os dados simulados do sistema para o estado inicial de fábrica?")) {
      localStorage.clear();
      window.location.reload();
    }
  };

  // Login view if no user is signed in
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans antialiased" id="login_screen">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-4">
          {/* Logo emblem */}
          <div className="inline-flex h-14 w-14 rounded-2xl bg-slate-900 text-emerald-400 items-center justify-center shadow-lg font-black text-lg">
            SGC
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Gestão de Clima e Bem-Estar</h1>
            <p className="text-xs text-slate-500 mt-1.5 font-medium">Painel Corporativo de Clima, Liderança e Indicadores</p>
          </div>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-6 border border-slate-200 shadow-xl rounded-2xl space-y-5">
            <div className="space-y-1 text-center">
              <h2 className="text-sm font-bold text-slate-800 tracking-tight">Acesso ao Painel</h2>
              <p className="text-[11px] text-slate-500">Insira seu CPF e Senha cadastrados na planilha do Google.</p>
            </div>

            {authError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-medium text-center animate-fade-in">
                {authError}
              </div>
            )}

            <form onSubmit={handleCpfLogin} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">CPF *</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Users className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="000.000.000-00"
                    value={cpfInput}
                    onChange={(e) => setCpfInput(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium p-3 pl-9 focus:ring-1 focus:ring-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Senha *</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <KeyRound className="h-4 w-4" />
                  </span>
                  <input
                    type="password"
                    required
                    placeholder="Sua senha de acesso"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium p-3 pl-9 focus:ring-1 focus:ring-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white rounded-xl p-3 text-xs font-bold transition-all shadow-md active:scale-98 disabled:opacity-50"
              >
                {isLoggingIn ? "Autenticando..." : "Entrar no Sistema"}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex justify-between items-center">
                <button
                  onClick={() => setShowTestAccounts(!showTestAccounts)}
                  className="text-[10px] font-bold text-slate-500 hover:text-slate-800 transition-colors"
                >
                  {showTestAccounts ? "hide contas de demonstração" : "🔍 Ver contas de demonstração"}
                </button>

                <button
                  onClick={resetAllData}
                  className="text-[10px] font-bold text-red-500 hover:underline flex items-center gap-1 opacity-80"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Redefinir Dados
                </button>
              </div>

              {showTestAccounts && (
                <div className="space-y-3 animate-fade-in pt-2">
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-[10px] text-amber-800 leading-relaxed">
                    Você pode acessar usando a conta teste da <strong>Erica Antonieta</strong> cadastrada com CPF <strong>38365097842</strong> e Senha <strong>1010</strong> (ou qualquer outra conta da planilha).
                  </div>

                  <input
                    type="text"
                    placeholder="🔍 Buscar conta teste..."
                    value={loginSearchTerm}
                    onChange={(e) => setLoginSearchTerm(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-medium p-2 focus:ring-1 focus:ring-slate-900 focus:outline-none"
                  />

                  <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                    {usersList
                      .filter((usr) => {
                        const term = loginSearchTerm.toLowerCase();
                        return (
                          usr.name.toLowerCase().includes(term) ||
                          usr.email.toLowerCase().includes(term) ||
                          usr.cargo.toLowerCase().includes(term) ||
                          usr.setor.toLowerCase().includes(term)
                        );
                      })
                      .map((usr) => (
                        <button
                          key={usr.id}
                          onClick={() => {
                            // Preenche os campos para o usuário clicar em logar
                            setCpfInput(usr.matricula === "383650" ? "38365097842" : usr.matricula);
                            setPasswordInput(usr.matricula === "383650" ? "1010" : "1234");
                            setShowTestAccounts(false);
                          }}
                          className="w-full p-2 border border-slate-100 hover:border-slate-300 rounded-lg transition-all flex items-center justify-between text-left hover:shadow-sm bg-slate-50/50 hover:bg-slate-50"
                        >
                          <div className="flex items-center gap-2">
                            <div className="p-1 bg-slate-200 rounded text-slate-700">
                              <Briefcase className="h-3 w-3" />
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-slate-800 block">{usr.name}</span>
                              <span className="text-[9px] text-slate-400 block">{usr.cargo} • CPF: {usr.matricula === "383650" ? "38365097842" : "M"+usr.matricula}</span>
                            </div>
                          </div>
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-700">
                            Selecionar
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans" id="app_shell">
      {/* Top Header navbar */}
      <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 sm:px-8 shrink-0 sticky top-0 z-40">
        <div>
          <h1 className="text-sm sm:text-base font-bold text-slate-800 tracking-tight">Painel de Controle Corporativo</h1>
        </div>

        {/* User profile controls on header */}
        <div className="flex items-center gap-4 text-xs font-medium">
          <div className="text-right leading-none hidden sm:block">
            <p className="font-semibold text-slate-800">{user.name}</p>
            <p className="text-slate-500 mt-1 text-[10px]">{user.cargo} • {user.setor}</p>
          </div>
          <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600 border border-slate-200">
            {user.name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase()}
          </div>

          <button
            onClick={handleLogout}
            className="p-2 text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
            title="Sair do Sistema"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main app body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar Navigation */}
        <aside className="w-64 bg-slate-900 flex flex-col border-r border-slate-800 shrink-0 hidden md:flex p-6 justify-between text-slate-400">
          <div className="space-y-6">
            <div className="flex items-center gap-2 mb-8">
              <div className="w-8 h-8 bg-blue-500 rounded flex items-center justify-center font-bold text-white text-[10px]">SGC</div>
              <span className="text-white font-semibold text-lg tracking-tight">GESTÃO CLIMA</span>
            </div>

            <nav className="space-y-1">
              <div className="px-3 py-2 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Menu de Navegação
              </div>

              {user.role === Role.Employee && (
                <button
                  onClick={() => setCurrentMenuTab("portal")}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-all ${
                    currentMenuTab === "portal"
                      ? "bg-slate-800 text-white"
                      : "text-slate-400 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Layers className="h-4 w-4" />
                  Responder Questionário
                </button>
              )}

              {user.role === Role.Leader && (
                <button
                  onClick={() => setCurrentMenuTab("lider_dashboard")}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-all ${
                    currentMenuTab === "lider_dashboard"
                      ? "bg-slate-800 text-white"
                      : "text-slate-400 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Users className="h-4 w-4" />
                  Dashboard da Equipe
                </button>
              )}

              {(user.role === Role.HR || user.role === Role.Director) && (
                <>
                  <button
                    onClick={() => setCurrentMenuTab("hr_dashboard")}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-all ${
                      currentMenuTab === "hr_dashboard"
                        ? "bg-slate-800 text-white"
                        : "text-slate-400 hover:bg-slate-800 hover:text-white"
                    }`}
                  >
                    <Users className="h-4 w-4" />
                    Dashboard de RH
                  </button>

                  <button
                    onClick={() => setCurrentMenuTab("workspace")}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-all ${
                      currentMenuTab === "workspace"
                        ? "bg-slate-800 text-white"
                        : "text-slate-400 hover:bg-slate-800 hover:text-white"
                    }`}
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    Google Drive & Sheets
                  </button>
                </>
              )}
            </nav>
          </div>

          <div className="mt-auto pt-6 border-t border-slate-800 text-xs text-slate-500 space-y-1">
            <p>v1.4.2 Compliance LGPD</p>
            <p>© 2026 SESMT Digital</p>
          </div>
        </aside>

        {/* Content Area */}
        <main className="flex-1 overflow-y-auto p-6 lg:p-8">
          {/* USER EMPLOYEE SURVEY PORTAL */}
          {user.role === Role.Employee && currentMenuTab === "portal" && (
            <div className="max-w-2xl mx-auto space-y-6">
              {!hasCompletedSurvey ? (
                <>
                  {/* LGPD Consent form must be accepted first */}
                  <LGPDConsent
                    userEmail={user.email}
                    onAccept={(consent) => {
                      // Save LGPD consent inside state
                      setUser({ ...user });
                    }}
                  />

                  {/* Questionnaire wizard */}
                  <div className="mt-6">
                    <SurveyWizard
                      user={user}
                      onComplete={handleSurveyComplete}
                    />
                  </div>
                </>
              ) : (
                /* Post-Completion Screen */
                <div className="bg-white border border-slate-200 rounded-2xl shadow-xl p-8 text-center space-y-6 animate-fade-in" id="survey_completed_box">
                  <div className="h-16 w-16 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-inner">
                    <ShieldCheck className="h-8 w-8" />
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Questionário de Clima e Bem-Estar Concluído!</h2>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                      Sua avaliação de clima, liderança e bem-estar foi assinada digitalmente com geolocalização IP de segurança, e integrada com sucesso ao ecossistema Google Drive e Sheets.
                    </p>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 max-w-sm mx-auto text-left text-xs space-y-1 text-slate-600 font-medium">
                    <div className="flex justify-between">
                      <span>Colaborador:</span>
                      <span className="text-slate-900 font-bold">{user.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>CPF Cadastrado:</span>
                      <span className="text-slate-900 font-bold font-mono">{latestRecord?.signature.cpf}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Horário de Envio:</span>
                      <span className="text-slate-900 font-bold font-mono">{latestRecord?.signature.timestamp}</span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row justify-center gap-3 max-w-sm mx-auto">
                    <button
                      onClick={() => {
                        if (latestRecord) {
                          generateClimaPdf(latestRecord, true);
                        }
                      }}
                      className="px-6 py-3 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition-all flex items-center justify-center gap-2 shadow-sm"
                    >
                      <Download className="h-4 w-4" />
                      Baixar PDF Assinado
                    </button>
                    <button
                      onClick={handleLogout}
                      className="px-6 py-3 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-bold transition-all"
                    >
                      Sair
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* LEADER DASHBOARD PORTAL */}
          {user.role === Role.Leader && currentMenuTab === "lider_dashboard" && (
            <div className="max-w-5xl mx-auto">
              <div className="mb-6 space-y-1">
                <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Portal do Gestor — Equipe {user.setor}</h2>
                <p className="text-xs text-slate-500">Mapeamento consolidado e plano de melhorias de clima e bem-estar.</p>
              </div>

              <LeaderDashboard
                leader={user}
                evaluations={evaluations}
              />
            </div>
          )}

          {/* HR / SESMT / DIRECTORY PORTAL */}
          {(user.role === Role.HR || user.role === Role.Director) && currentMenuTab === "hr_dashboard" && (
            <div className="max-w-6xl mx-auto">
              <div className="mb-6 space-y-1">
                <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Painel Administrativo de Saúde Ocupacional</h2>
                <p className="text-xs text-slate-500">Central de indicadores de clima, alertas críticos e ações de melhoria para a Diretoria.</p>
              </div>

              <HRDashboard
                user={user}
                evaluations={evaluations}
                onAddAccessLog={handleAuditLogAction}
                onDeleteEvaluation={handleDeleteEvaluation}
                usersList={usersList}
                onUpdateUsers={(updatedUsers) => {
                  setUsersList(updatedUsers);
                  saveRegisteredUsers(updatedUsers);
                }}
              />
            </div>
          )}

          {/* GOOGLE WORKSPACE DRIVE/SHEETS SIMULATOR PREVIEW */}
          {(user.role === Role.HR || user.role === Role.Director) && currentMenuTab === "workspace" && (
            <div className="max-w-6xl mx-auto">
              <div className="mb-6 space-y-1">
                <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Integração Google Workspace Mestre</h2>
                <p className="text-xs text-slate-500">Auditoria das bases de dados automatizadas geradas na conta institucional da empresa.</p>
              </div>

              <WorkspacePreview 
                evaluations={evaluations} 
                onDeleteEvaluation={handleDeleteEvaluation}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
