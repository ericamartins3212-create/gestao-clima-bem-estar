import React, { useState, useEffect, useRef } from "react";
import { Check, ClipboardList, PenTool, MapPin, Save, RotateCcw, AlertTriangle, ShieldCheck } from "lucide-react";
import { SurveyAnswers, SignatureData, UserProfile } from "../types";

interface SurveyWizardProps {
  user: UserProfile;
  onComplete: (answers: SurveyAnswers, signature: SignatureData) => void;
}

const DEFAULT_ANSWERS: SurveyAnswers = {
  q_org_atividades: 0,
  q_org_orientacao: 0,
  q_org_carga: 0,
  q_org_cumprir: 0,
  q_org_recursos: 0,

  q_lid_respeito: 0,
  q_lid_sugestoes: 0,
  q_lid_feedback: 0,
  q_lid_conflitos: 0,
  q_lid_resultados: 0,
  q_lid_prioridades: 0,
  q_lid_conversar: 0,
  q_lid_equilibrio: 0,
  q_lid_decisoes: 0,
  q_lid_desenvolvimento: 0,

  q_rel_respeito: 0,
  q_rel_equipe: 0,
  q_rel_ajuda: 0,
  q_rel_conflitos_freq: 0,
  q_rel_desrespeito_pres: 0,

  q_psi_pressao: 0,
  q_psi_estresse: 0,
  q_psi_descansar: 0,
  q_psi_medo_errar: 0,
  q_psi_saude_emocional: 0,
  q_psi_autonomia: 0,
  q_psi_equilibrio_vida: 0,

  q_seg_falar_problema: 0,
  q_seg_discordar: 0,
  q_seg_dignidade: 0,
  q_seg_nunca_humilhacao: 0,
  q_seg_nunca_ameacas: 0,
  q_seg_nunca_discriminacao: 0,

  obj_assedio_moral_sofreu: false,
  obj_assedio_moral_presenciou: false,
  obj_assedio_sexual_sofreu: false,
  obj_assedio_sexual_presenciou: false,
  obj_discriminacao: false,
  obj_ameaca: false,
  obj_agressao_verbal: false,
  obj_agressao_fisica: false,
  obj_deseja_rh: false,

  open_desconforto: "",
  open_melhorar: "",
  open_ocorrencia: "",
  open_observacoes: "",
  open_lider_feedback: "",
  open_segundo_trabalho: ""
};

export default function SurveyWizard({ user, onComplete }: SurveyWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [answers, setAnswers] = useState<SurveyAnswers>(DEFAULT_ANSWERS);
  
  // Signature info
  const [nomeCompleto, setNomeCompleto] = useState(user.name);
  const [cpf, setCpf] = useState("");
  const [geoCoords, setGeoCoords] = useState<{ latitude: number; longitude: number; accuracy: number } | undefined>(undefined);
  const [requestingGeo, setRequestingGeo] = useState(false);
  const [geoError, setGeoError] = useState("");
  const [signatureSaved, setSignatureSaved] = useState(false);
  const [validationError, setValidationError] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);

  // Auto-Save load
  useEffect(() => {
    const draft = localStorage.getItem(`clima_draft_${user.email}`);
    if (draft) {
      try {
        const parsed = JSON.parse(draft);
        setAnswers(parsed.answers);
        if (parsed.step) setCurrentStep(parsed.step);
      } catch (e) {
        console.error("Erro ao carregar rascunho:", e);
      }
    }
  }, [user.email]);

  // Auto-Save on answer changes
  const saveDraft = (currentAnswers: SurveyAnswers, step: number) => {
    localStorage.setItem(
      `clima_draft_${user.email}`,
      JSON.stringify({ answers: currentAnswers, step })
    );
  };

  const handleRatingChange = (questionKey: keyof SurveyAnswers, val: number) => {
    const updated = { ...answers, [questionKey]: val };
    setAnswers(updated);
    saveDraft(updated, currentStep);
    setValidationError("");
  };

  const handleBooleanChange = (questionKey: keyof SurveyAnswers, val: boolean) => {
    const updated = { ...answers, [questionKey]: val };
    setAnswers(updated);
    saveDraft(updated, currentStep);
  };

  const handleTextChange = (questionKey: keyof SurveyAnswers, text: string) => {
    const updated = { ...answers, [questionKey]: text };
    setAnswers(updated);
    saveDraft(updated, currentStep);
  };

  // Canvas drawing logic for Signature
  useEffect(() => {
    if (currentStep === 8 && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.strokeStyle = "#0f172a"; // slate-900
        ctx.lineWidth = 2.5;
        ctx.lineCap = "round";
      }
    }
  }, [currentStep]);

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    isDrawingRef.current = true;
    const rect = canvas.getBoundingClientRect();
    
    let clientX = 0;
    let clientY = 0;

    if ("touches" in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;

    if ("touches" in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    isDrawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureSaved(false);
  };

  // Request Geolocalização
  const handleGeolocation = () => {
    setRequestingGeo(true);
    setGeoError("");
    if (!navigator.geolocation) {
      setGeoError("Geolocalização não suportada neste navegador.");
      setRequestingGeo(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy
        });
        setRequestingGeo(false);
      },
      (err) => {
        console.error(err);
        setGeoError("Permissão de geolocalização negada pelo usuário.");
        setRequestingGeo(false);
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  // Step questions lists
  const stepsDef = [
    {
      num: 1,
      title: "Organização do Trabalho",
      desc: "Avalie como suas atividades e recursos são distribuídos.",
      questions: [
        { key: "q_org_atividades", label: "Sei exatamente quais são minhas atividades." },
        { key: "q_org_orientacao", label: "Recebo orientação suficiente para minhas tarefas." },
        { key: "q_org_carga", label: "Minha carga de trabalho é adequada e equilibrada." },
        { key: "q_org_cumprir", label: "Consigo cumprir minhas atividades dentro do horário contratado." },
        { key: "q_org_recursos", label: "Tenho recursos e ferramentas suficientes para trabalhar." }
      ]
    },
    {
      num: 2,
      title: "Liderança",
      desc: "Como você percebe a atuação de seu gestor imediato.",
      questions: [
        { key: "q_lid_respeito", label: "Meu gestor trata a equipe com respeito e dignidade." },
        { key: "q_lid_sugestoes", label: "Meu gestor escuta e considera as sugestões da equipe." },
        { key: "q_lid_feedback", label: "Recebo feedback construtivo sobre meu desempenho." },
        { key: "q_lid_conflitos", label: "Meu gestor resolve conflitos de maneira justa e madura." },
        { key: "q_lid_resultados", label: "Meu gestor reconhece resultados e esforços alcançados." },
        { key: "q_lid_prioridades", label: "Meu gestor comunica claramente as prioridades de trabalho." },
        { key: "q_lid_conversar", label: "Posso conversar abertamente com meu gestor sobre dificuldades." },
        { key: "q_lid_equilibrio", label: "Meu gestor demonstra equilíbrio emocional diante de pressões." },
        { key: "q_lid_decisoes", label: "Confio nas decisões técnicas e de gestão do meu líder." },
        { key: "q_lid_desenvolvimento", label: "Meu gestor incentiva meu desenvolvimento profissional." }
      ]
    },
    {
      num: 3,
      title: "Relacionamento",
      desc: "Avalie o clima de relacionamento entre seus colegas de setor.",
      questions: [
        { key: "q_rel_respeito", label: "Existe respeito mútuo constante entre meus colegas." },
        { key: "q_rel_equipe", label: "Trabalho em equipe de forma colaborativa e integrada." },
        { key: "q_rel_ajuda", label: "Sinto que posso pedir ajuda aos colegas quando preciso." },
        { key: "q_rel_conflitos_freq", label: "Existem conflitos frequentes que atrapalham o rendimento." },
        { key: "q_rel_desrespeito_pres", label: "Sofri ou presenciei situações de desrespeito de colegas recentemente." }
      ]
    },
    {
      num: 4,
      title: "Bem-Estar Ocupacional",
      desc: "Mapeamento de estresse, pressão e saúde emocional ocupacional.",
      questions: [
        { key: "q_psi_pressao", label: "Sinto excesso de pressão na execução das minhas atividades diárias." },
        { key: "q_psi_estresse", label: "Tenho estresse constante decorrente de minhas obrigações laborais." },
        { key: "q_psi_descansar", label: "Tenho dificuldade para descansar ou desligar do trabalho fora do expediente." },
        { key: "q_psi_medo_errar", label: "Tenho medo frequente de errar minhas atividades." },
        { key: "q_psi_saude_emocional", label: "Sinto que meu trabalho afeta negativamente minha saúde emocional." },
        { key: "q_psi_autonomia", label: "Tenho autonomia suficiente para organizar meu próprio trabalho." },
        { key: "q_psi_equilibrio_vida", label: "Tenho bom equilíbrio entre minha vida profissional e pessoal." }
      ]
    },
    {
      num: 5,
      title: "Segurança Psicológica",
      desc: "Percepção sobre segurança para se expressar e ser respeitado.",
      questions: [
        { key: "q_seg_falar_problema", label: "Sinto-me seguro para falar abertamente quando existe algum problema." },
        { key: "q_seg_discordar", label: "Posso discordar respeitosamente do meu gestor sem medo de represálias." },
        { key: "q_seg_dignidade", label: "Sinto-me tratado com dignidade em todas as interações profissionais." },
        { key: "q_seg_nunca_humilhacao", label: "Nunca sofri ou me senti humilhado no ambiente de trabalho." },
        { key: "q_seg_nunca_ameacas", label: "Nunca sofri ameaças implícitas ou explícitas no ambiente de trabalho." },
        { key: "q_seg_nunca_discriminacao", label: "Nunca sofri qualquer tipo de discriminação em minha unidade de atuação." }
      ]
    },
    {
      num: 6,
      title: "Perguntas Objetivas",
      desc: "Perguntas de triagem confidencial de apoio e bem-estar. Responda Sim ou Não.",
      questions: [
        { key: "obj_assedio_moral_sofreu", label: "Sofreu assédio moral no trabalho recentemente?" },
        { key: "obj_assedio_moral_presenciou", label: "Presenciou assédio moral no trabalho recentemente?" },
        { key: "obj_assedio_sexual_sofreu", label: "Sofreu assédio sexual no trabalho recentemente?" },
        { key: "obj_assedio_sexual_presenciou", label: "Presenciou assédio sexual no trabalho recentemente?" },
        { key: "obj_discriminacao", label: "Sofreu alguma discriminação ativa recente no trabalho?" },
        { key: "obj_ameaca", label: "Sofreu alguma ameaça direta por parte de colegas ou liderança?" },
        { key: "obj_agressao_verbal", label: "Sofreu alguma agressão verbal recente no ambiente corporativo?" },
        { key: "obj_agressao_fisica", label: "Sofreu alguma agressão física no ambiente corporativo?" },
        { key: "obj_deseja_rh", label: "Deseja conversar com o RH em caráter de sigilo e urgência?" }
      ]
    },
    {
      num: 7,
      title: "Questões Abertas",
      desc: "Espaço aberto e livre para que possa relatar pontos específicos ou sugestões.",
      questions: [
        { key: "open_desconforto", label: "O que mais lhe causa desconforto ou insatisfação no trabalho atual?", placeholder: "Ex: Prazos irreais, barulho, falta de alinhamento..." },
        { key: "open_melhorar", label: "O que você acredita que poderia melhorar no clima e rotina de trabalho?", placeholder: "Ex: Processos claros, reuniões mais produtivas, diálogo..." },
        { key: "open_lider_feedback", label: "Quem é o seu Líder e o que acha dele?", placeholder: "Escreva o nome do líder imediato e suas percepções sobre a gestão dele..." },
        { key: "open_segundo_trabalho", label: "Você possui um segundo trabalho ou executa alguma outra atividade informal?", placeholder: "Se sim, descreva brevemente a atividade e carga horária aproximada. Se não, pode deixar em branco ou escrever Não..." },
        { key: "open_ocorrencia", label: "Deseja registrar alguma ocorrência de conduta inadequada que presenciou?", placeholder: "Espaço para relatar data, setor, conduta inadequada ou desabafo..." },
        { key: "open_observacoes", label: "Quaisquer outras observações ou desabafos sobre seu bem-estar na empresa:", placeholder: "Fique à vontade para escrever..." }
      ]
    }
  ];

  // Validation
  const validateCurrentStep = (): boolean => {
    setValidationError("");
    if (currentStep <= 5) {
      const stepData = stepsDef[currentStep - 1];
      for (const q of stepData.questions) {
        if (answers[q.key as keyof SurveyAnswers] === 0) {
          setValidationError(`Por favor, responda a pergunta obrigatória: "${q.label}"`);
          return false;
        }
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateCurrentStep()) {
      setCurrentStep(currentStep + 1);
      window.scrollTo(0, 0);
    }
  };

  const handlePrev = () => {
    setCurrentStep(currentStep - 1);
    window.scrollTo(0, 0);
  };

  const handleSubmit = () => {
    if (!nomeCompleto.trim()) {
      setValidationError("O nome completo da assinatura é obrigatório.");
      return;
    }
    const cleanCpf = cpf.replace(/\D/g, "");
    if (cleanCpf.length !== 11) {
      setValidationError("Por favor, preencha um CPF válido com 11 dígitos.");
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    // Check if drawing has pixels or they marked saved
    const signaturePng = canvas.toDataURL("image/png");

    const finalSignature: SignatureData = {
      signaturePng,
      nomeCompleto,
      cpf: cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4"),
      timestamp: new Date().toLocaleString("pt-BR"),
      geolocation: geoCoords
    };

    // Remove draft
    localStorage.removeItem(`clima_draft_${user.email}`);

    onComplete(answers, finalSignature);
  };

  const progressPercent = Math.round((currentStep / 8) * 100);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-xl max-w-2xl mx-auto overflow-hidden animate-fade-in" id="survey_wizard_card">
      {/* Progress Header */}
      <div className="bg-slate-900 text-white p-6">
        <div className="flex justify-between items-center mb-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-emerald-400" />
            <span className="text-xs uppercase tracking-widest font-semibold text-slate-400">Questionário de Clima e Bem-Estar</span>
          </div>
          <span className="text-xs font-mono font-medium text-emerald-400 bg-slate-800 px-2.5 py-1 rounded-full border border-slate-700">
            Etapa {currentStep} de 8
          </span>
        </div>
        <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
          <div
            className="bg-emerald-500 h-full transition-all duration-500 rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="flex justify-between items-center mt-2 text-[10px] text-slate-400">
          <span>{progressPercent}% Concluído</span>
          <span className="flex items-center gap-1 text-emerald-400">
            <span className="h-1.5 w-1.5 bg-emerald-500 rounded-full animate-ping" />
            Rascunho salvo automaticamente
          </span>
        </div>
      </div>

      <div className="p-8 space-y-6">
        {/* Step Rendering */}
        {currentStep <= 5 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                {stepsDef[currentStep - 1].title}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {stepsDef[currentStep - 1].desc}
              </p>
            </div>

            <div className="space-y-5">
              {stepsDef[currentStep - 1].questions.map((q) => {
                const currentAnswer = answers[q.key as keyof SurveyAnswers] as number;
                return (
                  <div key={q.key} className="space-y-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                    <label className="text-xs font-semibold text-slate-800 leading-relaxed block">
                      {q.label} <span className="text-red-500">*</span>
                    </label>

                    {/* Scale button list 1 to 5 */}
                    <div className="grid grid-cols-5 gap-1.5 pt-1">
                      {[1, 2, 3, 4, 5].map((val) => {
                        const labels = ["Nunca", "Raramente", "Às vezes", "Frequente", "Sempre"];
                        const isSelected = currentAnswer === val;
                        return (
                          <button
                            key={val}
                            onClick={() => handleRatingChange(q.key as keyof SurveyAnswers, val)}
                            className={`py-3 px-1.5 rounded-lg flex flex-col items-center justify-between transition-all border text-center ${
                              isSelected
                                ? "bg-slate-900 border-slate-900 text-white shadow-sm ring-1 ring-slate-900"
                                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            <span className="text-xs font-bold">{val}</span>
                            <span className="text-[9px] mt-1 tracking-tighter opacity-80 select-none">
                              {labels[val - 1]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 6: Objetivas (Sim/Não) */}
        {currentStep === 6 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                {stepsDef[5].title}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {stepsDef[5].desc}
              </p>
            </div>

            <div className="space-y-4">
              {stepsDef[5].questions.map((q) => {
                const currentVal = answers[q.key as keyof SurveyAnswers] as boolean;
                const isHarassment = q.key.includes("assedio") || q.key.includes("discriminacao") || q.key.includes("ameaca") || q.key.includes("agressao");
                return (
                  <div
                    key={q.key}
                    className={`p-4 rounded-xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      currentVal && isHarassment
                        ? "bg-red-50 border-red-200"
                        : "bg-slate-50 border-slate-100"
                    }`}
                  >
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-slate-800 leading-relaxed block">
                        {q.label}
                      </span>
                      {currentVal && isHarassment && (
                        <span className="text-[10px] font-medium text-red-600 flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          Alerta prioritário do SESMT ativo.
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleBooleanChange(q.key as keyof SurveyAnswers, true)}
                        className={`flex-1 md:flex-initial px-5 py-2 rounded-lg text-xs font-semibold transition-all border ${
                          currentVal === true
                            ? "bg-slate-900 border-slate-900 text-white shadow-sm"
                            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        Sim
                      </button>
                      <button
                        onClick={() => handleBooleanChange(q.key as keyof SurveyAnswers, false)}
                        className={`flex-1 md:flex-initial px-5 py-2 rounded-lg text-xs font-semibold transition-all border ${
                          currentVal === false
                            ? "bg-slate-900 border-slate-900 text-white shadow-sm"
                            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        Não
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 7: Abertas */}
        {currentStep === 7 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                {stepsDef[6].title}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {stepsDef[6].desc}
              </p>
            </div>

            <div className="space-y-4">
              {stepsDef[6].questions.map((q) => {
                const currentVal = answers[q.key as keyof SurveyAnswers] as string;
                return (
                  <div key={q.key} className="space-y-2">
                    <label className="text-xs font-semibold text-slate-800 block">
                      {q.label}
                    </label>
                    <textarea
                      value={currentVal}
                      onChange={(e) => handleTextChange(q.key as keyof SurveyAnswers, e.target.value)}
                      placeholder={q.placeholder}
                      className="w-full h-24 p-3 border border-slate-200 rounded-xl text-xs focus:ring-1 focus:ring-slate-900 focus:border-slate-900 resize-none outline-none"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 8: Digital Signature Area */}
        {currentStep === 8 && (
          <div className="space-y-6">
            <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-xl flex gap-3 text-emerald-800 text-xs">
              <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Fase Final de Homologação Técnico-Ocupacional</p>
                <p className="leading-relaxed mt-0.5">
                  Por favor, revise suas informações abaixo, conceda autorização de geolocalização auditada e realize sua assinatura eletrônica na caixa designada.
                </p>
              </div>
            </div>

            {/* Fields form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-600 block uppercase tracking-wider">
                  Nome Completo do Declarante
                </label>
                <input
                  type="text"
                  value={nomeCompleto}
                  onChange={(e) => setNomeCompleto(e.target.value)}
                  className="w-full p-3 border border-slate-200 rounded-xl text-xs focus:ring-1 focus:ring-slate-900 focus:border-slate-900 bg-slate-50 font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-600 block uppercase tracking-wider">
                  CPF (Apenas números)
                </label>
                <input
                  type="text"
                  placeholder="Ex: 12345678901"
                  value={cpf}
                  onChange={(e) => setCpf(e.target.value.replace(/\D/g, "").slice(0, 11))}
                  className="w-full p-3 border border-slate-200 rounded-xl text-xs focus:ring-1 focus:ring-slate-900 focus:border-slate-900 font-medium"
                />
              </div>
            </div>

            {/* Geolocation Section */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h4 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-slate-500" />
                  Geolocalização do IP de Registro
                </h4>
                {geoCoords ? (
                  <p className="text-[11px] font-mono text-slate-600">
                    Registrado: {geoCoords.latitude.toFixed(5)}, {geoCoords.longitude.toFixed(5)} (+/- {geoCoords.accuracy.toFixed(1)}m)
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Opcional, porém recomendável para aumentar a validade técnica jurídica do laudo.
                  </p>
                )}
                {geoError && <p className="text-[10px] text-amber-600 font-medium">{geoError}</p>}
              </div>

              <button
                onClick={handleGeolocation}
                disabled={requestingGeo || !!geoCoords}
                className={`px-4 py-2 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-all ${
                  geoCoords
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {requestingGeo ? "Localizando..." : geoCoords ? "Localizado ✓" : "Autorizar Local"}
              </button>
            </div>

            {/* Visual Signature Box */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                  <PenTool className="h-4 w-4 text-slate-500" />
                  Assinatura Digital (Use Mouse ou Dedo na tela)
                </label>
                <button
                  onClick={clearCanvas}
                  className="text-[10px] font-semibold text-red-500 flex items-center gap-1 hover:underline"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Limpar Área
                </button>
              </div>

              <div className="border-2 border-dashed border-slate-300 rounded-xl overflow-hidden bg-white relative">
                <canvas
                  ref={canvasRef}
                  width={600}
                  height={220}
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                  className="w-full h-[180px] cursor-crosshair block"
                />
              </div>
              <p className="text-[10px] text-slate-400 text-center italic">
                Ao assinar acima, você certifica que todas as informações prestadas são verdadeiras.
              </p>
            </div>
          </div>
        )}

        {/* Validation Error Alert */}
        {validationError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-medium animate-fade-in flex gap-2 items-center">
            <span className="h-2 w-2 rounded-full bg-red-600 shrink-0" />
            {validationError}
          </div>
        )}

        {/* Wizard Footer Nav */}
        <div className="flex justify-between pt-4 border-t border-slate-100">
          {currentStep > 1 ? (
            <button
              onClick={handlePrev}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-all"
            >
              Voltar
            </button>
          ) : (
            <div />
          )}

          {currentStep < 8 ? (
            <button
              onClick={handleNext}
              className="px-6 py-2.5 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-all shadow-sm flex items-center gap-1.5"
            >
              Avançar
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              className="px-8 py-3 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition-all shadow-md active:scale-98 flex items-center gap-1.5"
            >
              <Check className="h-4 w-4" />
              Finalizar e Gerar PDF
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
