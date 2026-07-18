import { EvaluationRecord, Role, UserProfile, AccessLog, AlertOccurrence, EmailLog, ActionPlan } from "../types";
import { calculateIndicators, calculateOverallScore, checkAlerts } from "../utils/indicators";

export const SETORES = [
  "Tecnologia",
  "Produção",
  "Logística",
  "Administrativo",
  "Atendimento",
  "Comercial",
  "SESMT"
];

export const UNIDADES = [
  "Matriz - São Paulo",
  "Filial - Campinas",
  "Filial - Rio de Janeiro",
  "Centro de Distribuição - Extrema"
];

export const LIDERES = [
  { name: "Carlos Silva", setor: "Tecnologia" },
  { name: "Amanda Souza", setor: "Produção" },
  { name: "Roberto Santos", setor: "Logística" },
  { name: "Fernanda Costa", setor: "Administrativo" },
  { name: "Juliana Dias", setor: "Atendimento" },
  { name: "Marcos Oliveira", setor: "Comercial" },
  { name: "Dra. Sandra Regina", setor: "SESMT" }
];

export const MOCK_USERS: UserProfile[] = [
  {
    id: "user_emp1",
    name: "Ana Oliveira",
    email: "ana.oliveira@empresa.com.br",
    role: Role.Employee,
    cargo: "Analista de Sistemas",
    setor: "Tecnologia",
    liderImediato: "Carlos Silva",
    matricula: "MT-4091",
    unidade: "Matriz - São Paulo"
  },
  {
    id: "user_emp2",
    name: "Bruno Gouveia",
    email: "bruno.gouveia@empresa.com.br",
    role: Role.Employee,
    cargo: "Operador de Máquinas",
    setor: "Produção",
    liderImediato: "Amanda Souza",
    matricula: "OP-8821",
    unidade: "Filial - Campinas"
  },
  {
    id: "user_emp3",
    name: "Camila Fernandes",
    email: "camila.f@empresa.com.br",
    role: Role.Employee,
    cargo: "Auxiliar Administrativo",
    setor: "Administrativo",
    liderImediato: "Fernanda Costa",
    matricula: "AD-1011",
    unidade: "Matriz - São Paulo"
  },
  {
    id: "user_leader1",
    name: "Carlos Silva",
    email: "carlos.silva@empresa.com.br",
    role: Role.Leader,
    cargo: "Coordenador de TI",
    setor: "Tecnologia",
    matricula: "GL-1002",
    unidade: "Matriz - São Paulo"
  },
  {
    id: "user_leader2",
    name: "Amanda Souza",
    email: "amanda.souza@empresa.com.br",
    role: Role.Leader,
    cargo: "Supervisora de Operações",
    setor: "Produção",
    matricula: "GL-3021",
    unidade: "Filial - Campinas"
  },
  {
    id: "user_hr",
    name: "Mariana Alencar",
    email: "ericamartins3212@gmail.com", // Set to user's real email so they can log in as HR automatically!
    role: Role.HR,
    cargo: "Gerente de DHO & SESMT",
    setor: "SESMT",
    matricula: "RH-9901",
    unidade: "Matriz - São Paulo"
  },
  {
    id: "user_dir",
    name: "Dr. Roberto Albuquerque",
    email: "diretoria@empresa.com.br",
    role: Role.Director,
    cargo: "Diretor de Operações",
    setor: "Diretoria",
    matricula: "DR-0001",
    unidade: "Matriz - São Paulo"
  }
];

export function getRegisteredUsers(): UserProfile[] {
  const local = localStorage.getItem("clima_users");
  if (local) {
    try {
      return JSON.parse(local);
    } catch {
      // Fallback
    }
  }
  localStorage.setItem("clima_users", JSON.stringify(MOCK_USERS));
  return MOCK_USERS;
}

export function saveRegisteredUsers(users: UserProfile[]) {
  localStorage.setItem("clima_users", JSON.stringify(users));
}

// Seed raw answers to generate highly convincing mock evaluation history
const BASE_ANSWERS_FAVORABLE = {
  q_org_atividades: 5, q_org_orientacao: 5, q_org_carga: 4, q_org_cumprir: 4, q_org_recursos: 5,
  q_lid_respeito: 5, q_lid_sugestoes: 5, q_lid_feedback: 4, q_lid_conflitos: 4, q_lid_resultados: 5,
  q_lid_prioridades: 5, q_lid_conversar: 5, q_lid_equilibrio: 4, q_lid_decisoes: 4, q_lid_desenvolvimento: 5,
  q_rel_respeito: 5, q_rel_equipe: 5, q_rel_ajuda: 5, q_rel_conflitos_freq: 1, q_rel_desrespeito_pres: 1,
  q_psi_pressao: 2, q_psi_estresse: 2, q_psi_descansar: 1, q_psi_medo_errar: 1, q_psi_saude_emocional: 1,
  q_psi_autonomia: 4, q_psi_equilibrio_vida: 5,
  q_seg_falar_problema: 5, q_seg_discordar: 4, q_seg_dignidade: 5, q_seg_nunca_humilhacao: 5, q_seg_nunca_ameacas: 5, q_seg_nunca_discriminacao: 5,
  obj_assedio_moral_sofreu: false, obj_assedio_moral_presenciou: false,
  obj_assedio_sexual_sofreu: false, obj_assedio_sexual_presenciou: false,
  obj_discriminacao: false, obj_ameaca: false, obj_agressao_verbal: false, obj_agressao_fisica: false,
  obj_deseja_rh: false,
  open_desconforto: "Sem reclamações. O ambiente de trabalho é excelente.",
  open_melhorar: "Manter as sessões semanais de feedback de equipe.",
  open_ocorrencia: "", open_observacoes: "Estou satisfeito com minha atual liderança.",
  open_lider_feedback: "Meu líder é muito atencioso, sabe ouvir a equipe e orienta muito bem em todas as etapas.",
  open_segundo_trabalho: "Não possuo nenhum outro vínculo profissional."
};

const BASE_ANSWERS_MEDIUM = {
  q_org_atividades: 4, q_org_orientacao: 3, q_org_carga: 3, q_org_cumprir: 3, q_org_recursos: 3,
  q_lid_respeito: 4, q_lid_sugestoes: 3, q_lid_feedback: 2, q_lid_conflitos: 3, q_lid_resultados: 3,
  q_lid_prioridades: 4, q_lid_conversar: 3, q_lid_equilibrio: 3, q_lid_decisoes: 3, q_lid_desenvolvimento: 2,
  q_rel_respeito: 4, q_rel_equipe: 4, q_rel_ajuda: 3, q_rel_conflitos_freq: 3, q_rel_desrespeito_pres: 2,
  q_psi_pressao: 3, q_psi_estresse: 3, q_psi_descansar: 3, q_psi_medo_errar: 3, q_psi_saude_emocional: 3,
  q_psi_autonomia: 3, q_psi_equilibrio_vida: 3,
  q_seg_falar_problema: 3, q_seg_discordar: 3, q_seg_dignidade: 4, q_seg_nunca_humilhacao: 4, q_seg_nunca_ameacas: 5, q_seg_nunca_discriminacao: 4,
  obj_assedio_moral_sofreu: false, obj_assedio_moral_presenciou: false,
  obj_assedio_sexual_sofreu: false, obj_assedio_sexual_presenciou: false,
  obj_discriminacao: false, obj_ameaca: false, obj_agressao_verbal: false, obj_agressao_fisica: false,
  obj_deseja_rh: false,
  open_desconforto: "Falta de alinhamento em algumas demandas urgentes de última hora.",
  open_melhorar: "Melhorar os treinamentos operacionais e fluxos de processos.",
  open_ocorrencia: "", open_observacoes: "Líder se esforça mas a equipe está reduzida.",
  open_lider_feedback: "O líder é bem intencionado, porém às vezes se ausenta por excesso de reuniões corporativas.",
  open_segundo_trabalho: "Não, apenas trabalho aqui."
};

const BASE_ANSWERS_CRITICAL = {
  q_org_atividades: 3, q_org_orientacao: 2, q_org_carga: 5, q_org_cumprir: 2, q_org_recursos: 2,
  q_lid_respeito: 2, q_lid_sugestoes: 1, q_lid_feedback: 1, q_lid_conflitos: 1, q_lid_resultados: 1,
  q_lid_prioridades: 2, q_lid_conversar: 1, q_lid_equilibrio: 2, q_lid_decisoes: 2, q_lid_desenvolvimento: 1,
  q_rel_respeito: 3, q_rel_equipe: 2, q_rel_ajuda: 2, q_rel_conflitos_freq: 5, q_rel_desrespeito_pres: 4,
  q_psi_pressao: 5, q_psi_estresse: 5, q_psi_descansar: 5, q_psi_medo_errar: 5, q_psi_saude_emocional: 5,
  q_psi_autonomia: 1, q_psi_equilibrio_vida: 1,
  q_seg_falar_problema: 1, q_seg_discordar: 1, q_seg_dignidade: 2, q_seg_nunca_humilhacao: 1, q_seg_nunca_ameacas: 2, q_seg_nunca_discriminacao: 2,
  obj_assedio_moral_sofreu: true, obj_assedio_moral_presenciou: true,
  obj_assedio_sexual_sofreu: false, obj_assedio_sexual_presenciou: false,
  obj_discriminacao: true, obj_ameaca: false, obj_agressao_verbal: true, obj_agressao_fisica: false,
  obj_deseja_rh: true,
  open_desconforto: "O excesso de cobrança de forma ríspida perante os outros colegas.",
  open_melhorar: "Treinamento de respeito para a coordenação da produção.",
  open_ocorrencia: "Fui chamado de incompetente na frente de toda a equipe de turno.",
  open_observacoes: "Gostaria de falar com o RH em sigilo o quanto antes, pois isso está afetando meu sono.",
  open_lider_feedback: "O líder imediato é muito agressivo nas cobranças, não tem paciência e expõe os colaboradores.",
  open_segundo_trabalho: "Sim, realizo entregas como motorista de aplicativo nos finais de semana para complementar renda."
};

const MOCK_HISTORICAL_USERS = [
  { name: "João Pedro", email: "joao.pedro@empresa.com.br", cargo: "Auxiliar de Logística", setor: "Logística", lider: "Roberto Santos", matricula: "LG-2122", unidade: "Centro de Distribuição - Extrema" },
  { name: "Gisela Ramos", email: "gisela.ramos@empresa.com.br", cargo: "Assistente Administrativo", setor: "Administrativo", lider: "Fernanda Costa", matricula: "AD-5044", unidade: "Matriz - São Paulo" },
  { name: "Sandro Medeiros", email: "sandro.m@empresa.com.br", cargo: "Líder de Turno", setor: "Produção", lider: "Amanda Souza", matricula: "OP-4311", unidade: "Filial - Campinas" },
  { name: "Daniela Santos", email: "daniela.s@empresa.com.br", cargo: "Analista de Suporte", setor: "Atendimento", lider: "Juliana Dias", matricula: "AT-3011", unidade: "Matriz - São Paulo" },
  { name: "Fabio Henrique", email: "fabio.h@empresa.com.br", cargo: "Desenvolvedor Backend", setor: "Tecnologia", lider: "Carlos Silva", matricula: "TI-8812", unidade: "Matriz - São Paulo" },
  { name: "Tatiane Luz", email: "tatiane.l@empresa.com.br", cargo: "Consultora de Vendas", setor: "Comercial", lider: "Marcos Oliveira", matricula: "CM-2201", unidade: "Filial - Rio de Janeiro" },
  { name: "Lucas Andrade", email: "lucas.a@empresa.com.br", cargo: "Operador de Logística", setor: "Logística", lider: "Roberto Santos", matricula: "LG-8092", unidade: "Centro de Distribuição - Extrema" },
  { name: "Patricia Gomes", email: "patricia.g@empresa.com.br", cargo: "Designer UI/UX", setor: "Tecnologia", lider: "Carlos Silva", matricula: "TI-3329", unidade: "Matriz - São Paulo" },
  { name: "Ricardo Dias", email: "ricardo.dias@empresa.com.br", cargo: "Operador de Produção", setor: "Produção", lider: "Amanda Souza", matricula: "OP-9011", unidade: "Filial - Campinas" },
  { name: "Helena Moreira", email: "helena.m@empresa.com.br", cargo: "Analista de Atendimento", setor: "Atendimento", lider: "Juliana Dias", matricula: "AT-2122", unidade: "Matriz - São Paulo" },
  { name: "Gabriel Souza", email: "gabriel.s@empresa.com.br", cargo: "Gerente de Contas", setor: "Comercial", lider: "Marcos Oliveira", matricula: "CM-4122", unidade: "Filial - Rio de Janeiro" },
  { name: "Claudio Neves", email: "claudio.n@empresa.com.br", cargo: "Operador de Máquinas", setor: "Produção", lider: "Amanda Souza", matricula: "OP-8711", unidade: "Filial - Campinas" }
];

export function getInitialEvaluations(): EvaluationRecord[] {
  const local = localStorage.getItem("clima_evaluations");
  if (local) {
    try {
      return JSON.parse(local);
    } catch {
      // Fallback
    }
  }

  // Generate 12 high-fidelity mock records
  const initialRecords: EvaluationRecord[] = [];
  const years = [2026, 2026, 2026, 2026];
  const months = ["05", "06", "07"];

  MOCK_HISTORICAL_USERS.forEach((usr, idx) => {
    // Determine profile quality based on index
    let answers = { ...BASE_ANSWERS_FAVORABLE };
    if (idx % 3 === 1) {
      answers = { ...BASE_ANSWERS_MEDIUM };
    } else if (idx === 8 || idx === 11) { // Make some critical records
      answers = { ...BASE_ANSWERS_CRITICAL };
    }

    // Slightly randomize ratings for high fidelity
    Object.keys(answers).forEach((k) => {
      const key = k as keyof typeof answers;
      if (typeof answers[key] === "number") {
        const currentVal = answers[key] as number;
        if (currentVal > 1 && currentVal < 5) {
          const shift = Math.random() > 0.5 ? 1 : -1;
          (answers[key] as number) = Math.max(1, Math.min(5, currentVal + shift));
        }
      }
    });

    const month = months[idx % months.length];
    const year = years[idx % years.length];
    const day = String((idx * 2) + 3).padStart(2, '0');
    const mockDateStr = `${year}-${month}-${day}`;
    const mockTimeStr = `1${idx % 8}:30:22`;

    const indicators = calculateIndicators(answers);
    const overallScore = calculateOverallScore(indicators);
    const alertsTriggered = checkAlerts(answers, indicators);

    const record: EvaluationRecord = {
      id: `record_${idx + 1}`,
      userId: `user_mock_${idx}`,
      userEmail: usr.email,
      userName: usr.name,
      cargo: usr.cargo,
      setor: usr.setor,
      lider: usr.lider,
      matricula: usr.matricula,
      unidade: usr.unidade,
      timestamp: `${mockDateStr}T${mockTimeStr}`,
      date: mockDateStr,
      time: mockTimeStr,
      lgpd: {
        accepted: true,
        timestamp: `${mockDateStr} ${mockTimeStr}`,
        ip: `192.168.10.${100 + idx}`,
        version: "v1.2"
      },
      answers,
      signature: {
        signaturePng: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAsAAAAKCAYAAABss3IQAAAAL0lEQVQYV2P8z8AARIDYmAFEgwSAgRFIAmNDpUEMIEkkYGBEFYBpIC6pEIEqYDAAALqUBAL61L9pAAAAAElFTkSuQmCC",
        nomeCompleto: usr.name,
        cpf: `123.456.789-${idx}${idx}`,
        timestamp: `${mockDateStr} ${mockTimeStr}`
      },
      indicators,
      overallScore,
      pdfUrl: `#`, // Built dynamically
      status: "Completo",
      alertsTriggered
    };

    record.pdfUrl = `/drive/clima_organizacional/${year}/${month}/${usr.setor}/${usr.name.replace(/\s+/g, '_')}.pdf`;
    initialRecords.push(record);
  });

  localStorage.setItem("clima_evaluations", JSON.stringify(initialRecords));
  return initialRecords;
}

export function saveEvaluations(records: EvaluationRecord[]) {
  localStorage.setItem("clima_evaluations", JSON.stringify(records));
}

// Access Logs (Auditoria)
export function getAccessLogs(): AccessLog[] {
  const local = localStorage.getItem("clima_access_logs");
  if (local) {
    try {
      return JSON.parse(local);
    } catch {
      // Fallback
    }
  }

  const logs: AccessLog[] = [
    {
      id: "log_1",
      timestamp: "2026-07-16T09:12:00",
      userEmail: "ericamartins3212@gmail.com",
      userName: "Mariana Alencar",
      role: Role.HR,
      action: "Login",
      details: "Acesso ao painel administrativo de RH realizado com sucesso.",
      ip: "177.34.201.88"
    },
    {
      id: "log_2",
      timestamp: "2026-07-16T10:05:43",
      userEmail: "ericamartins3212@gmail.com",
      userName: "Mariana Alencar",
      role: Role.HR,
      action: "Visualização de Resposta Individual",
      details: "Acesso detalhado das respostas do colaborador Ricardo Dias (Produção) devido a alertas de assédio.",
      ip: "177.34.201.88"
    },
    {
      id: "log_3",
      timestamp: "2026-07-16T11:45:10",
      userEmail: "amanda.souza@empresa.com.br",
      userName: "Amanda Souza",
      role: Role.Leader,
      action: "Login / Dashboard Gestor",
      details: "Consulta aos indicadores consolidados de sua equipe da Produção.",
      ip: "189.9.22.41"
    },
    {
      id: "log_4",
      timestamp: "2026-07-16T14:15:22",
      userEmail: "diretoria@empresa.com.br",
      userName: "Dr. Roberto Albuquerque",
      role: Role.Director,
      action: "Consulta Consolidada",
      details: "Acesso aos relatórios gerais de clima, liderança e bem-estar organizacionais.",
      ip: "200.141.10.12"
    }
  ];

  localStorage.setItem("clima_access_logs", JSON.stringify(logs));
  return logs;
}

export function addAccessLog(email: string, name: string, role: Role, action: string, details: string) {
  const current = getAccessLogs();
  const newLog: AccessLog = {
    id: `log_${Date.now()}`,
    timestamp: new Date().toISOString().replace(/\.\d+Z$/, ""),
    userEmail: email,
    userName: name,
    role,
    action,
    details,
    ip: "189.123.10.22"
  };
  localStorage.setItem("clima_access_logs", JSON.stringify([newLog, ...current]));
}

// Simulated Email Notifications for Alerts
export function getEmailLogs(): EmailLog[] {
  const local = localStorage.getItem("clima_email_logs");
  if (local) {
    try {
      return JSON.parse(local);
    } catch {
      // Fallback
    }
  }

  const emails: EmailLog[] = [
    {
      id: "mail_1",
      timestamp: "2026-06-15T15:32:00",
      to: "rh.alertas@empresa.com.br",
      subject: "🚨 ALERTA SGC: Ocorrência Crítica Sinalizada por Ricardo Dias",
      body: "Prezada equipe do RH,\n\nO sistema de Gestão de Clima e Bem-Estar detectou uma ocorrência crítica para o colaborador Ricardo Dias (Setor: Produção, Líder imediato: Amanda Souza).\n\nAlertas disparados:\n- Sofreu Assédio Moral\n- Sofreu Agressão Verbal\n- Colaborador solicitou atendimento do RH\n- Indicador de Estresse Crítico\n\nA linha correspondente foi destacada em VERMELHO na planilha master do Google Sheets.\n\nPor favor, acesse o painel de RH para analisar as respostas individuais, o plano de ação e agendar atendimento seguro respeitando a LGPD.\n\nAtenciosamente,\nSistema de Gestão de Clima Automatizado.",
      sentStatus: true
    },
    {
      id: "mail_2",
      timestamp: "2026-07-09T17:10:45",
      to: "rh.alertas@empresa.com.br",
      subject: "🚨 ALERTA SGC: Solicitação de Atendimento do RH - Claudio Neves",
      body: "Prezada equipe do RH,\n\nO sistema de Gestão de Clima e Bem-Estar detectou um alerta para o colaborador Claudio Neves (Setor: Produção, Líder imediato: Amanda Souza).\n\nAlertas disparados:\n- Colaborador solicitou atendimento do RH\n- Indicador de Sobrecarga Crítico\n\nPor favor, realize a triagem da ocorrência no painel administrativo.\n\nAtenciosamente,\nSistema de Gestão de Clima Automatizado.",
      sentStatus: true
    }
  ];

  localStorage.setItem("clima_email_logs", JSON.stringify(emails));
  return emails;
}

export function triggerEmailAlert(record: EvaluationRecord, reasons: string[]) {
  const current = getEmailLogs();
  const reasonsList = reasons.map(r => `- ${r}`).join("\n");
  const newMail: EmailLog = {
    id: `mail_${Date.now()}`,
    timestamp: new Date().toISOString().replace(/\.\d+Z$/, ""),
    to: "rh.alertas@empresa.com.br",
    subject: `🚨 ALERTA SGC: Ocorrência Crítica Sinalizada por ${record.userName}`,
    body: `Prezada equipe de RH,\n\nO sistema de Gestão de Clima detectou uma ocorrência com alertas ativos para o colaborador:\n\nNome: ${record.userName}\nSetor: ${record.setor}\nLíder Imediato: ${record.lider}\nCPF: ${record.signature.cpf}\nUnidade: ${record.unidade}\n\nAlertas disparados:\n${reasonsList}\n\nAções automáticas tomadas:\n1. A linha correspondente na planilha Google Sheets foi destacada em vermelho.\n2. O PDF oficial assinado digitalmente foi gerado e salvo no Drive em: ${record.pdfUrl}\n3. Este registro de auditoria foi anexado aos logs de segurança.\n\nPor favor, acesse o Painel de RH do sistema para triagem, respeito absoluto à LGPD e início do plano de intervenção.\n\nAtenciosamente,\nSistema de Gestão de Clima Automatizado.`,
    sentStatus: true
  };
  localStorage.setItem("clima_email_logs", JSON.stringify([newMail, ...current]));
}

// Action Plans (Planos de Ação) for Leaders & HR
export function getActionPlans(): ActionPlan[] {
  const local = localStorage.getItem("clima_action_plans");
  if (local) {
    try {
      return JSON.parse(local);
    } catch {
      // Fallback
    }
  }

  const plans: ActionPlan[] = [
    {
      id: "plan_1",
      setor: "Produção",
      lider: "Amanda Souza",
      title: "Workshop de Comunicação Não-Violenta",
      description: "Realizar treinamento obrigatório de CNV e postura profissional para todos os líderes de turno e supervisores da Produção.",
      status: "Em Andamento",
      targetDate: "2026-08-30",
      createdBy: "Mariana Alencar",
      createdAt: "2026-07-01"
    },
    {
      id: "plan_2",
      setor: "Logística",
      lider: "Roberto Santos",
      title: "Redistribuição de Carga Horária e Descanso",
      description: "Análise da escala de turnos do Centro de Distribuição devido a indicações de cansaço extremo e estresse moderado na equipe.",
      status: "Pendente",
      targetDate: "2026-08-15",
      createdBy: "Mariana Alencar",
      createdAt: "2026-07-10"
    },
    {
      id: "plan_3",
      setor: "Tecnologia",
      lider: "Carlos Silva",
      title: "Sessões Individuais de Desenvolvimento",
      description: "Implementar feedbacks quinzenais individuais com foco em apoiar a autonomia e saúde emocional da equipe de TI.",
      status: "Concluído",
      targetDate: "2026-07-15",
      createdBy: "Carlos Silva",
      createdAt: "2026-06-15"
    }
  ];

  localStorage.setItem("clima_action_plans", JSON.stringify(plans));
  return plans;
}

export function saveActionPlans(plans: ActionPlan[]) {
  localStorage.setItem("clima_action_plans", JSON.stringify(plans));
}
