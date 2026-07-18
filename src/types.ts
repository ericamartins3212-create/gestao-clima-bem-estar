export enum Role {
  Employee = "Colaborador",
  Leader = "Gestor",
  HR = "RH/SESMT",
  Director = "Diretoria"
}

export enum TrafficLight {
  Red = "Vermelho",
  Yellow = "Amarelo",
  Green = "Verde"
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  cargo: string;
  setor: string;
  liderImediato?: string;
  matricula: string;
  unidade: string;
}

export interface LGPDConsent {
  accepted: boolean;
  timestamp: string;
  ip: string;
  version: string;
}

export interface SurveyAnswers {
  // Bloco 1 - Organização do Trabalho (1 to 5)
  q_org_atividades: number;
  q_org_orientacao: number;
  q_org_carga: number;
  q_org_cumprir: number;
  q_org_recursos: number;

  // Bloco 2 - Liderança (1 to 5)
  q_lid_respeito: number;
  q_lid_sugestoes: number;
  q_lid_feedback: number;
  q_lid_conflitos: number;
  q_lid_resultados: number;
  q_lid_prioridades: number;
  q_lid_conversar: number;
  q_lid_equilibrio: number;
  q_lid_decisoes: number;
  q_lid_desenvolvimento: number;

  // Bloco 3 - Relacionamento (1 to 5)
  q_rel_respeito: number;
  q_rel_equipe: number;
  q_rel_ajuda: number;
  q_rel_conflitos_freq: number; // negative
  q_rel_desrespeito_pres: number; // negative

  // Bloco 4 - Bem-Estar Ocupacional (1 to 5)
  q_psi_pressao: number; // negative
  q_psi_estresse: number; // negative
  q_psi_descansar: number; // negative
  q_psi_medo_errar: number; // negative
  q_psi_saude_emocional: number; // negative
  q_psi_autonomia: number;
  q_psi_equilibrio_vida: number;

  // Bloco 5 - Segurança Psicológica (1 to 5)
  q_seg_falar_problema: number;
  q_seg_discordar: number;
  q_seg_dignidade: number;
  q_seg_nunca_humilhacao: number;
  q_seg_nunca_ameacas: number;
  q_seg_nunca_discriminacao: number;

  // Bloco 6 - Perguntas Objetivas (boolean: true = Sim, false = Não)
  obj_assedio_moral_sofreu: boolean;
  obj_assedio_moral_presenciou: boolean;
  obj_assedio_sexual_sofreu: boolean;
  obj_assedio_sexual_presenciou: boolean;
  obj_discriminacao: boolean;
  obj_ameaca: boolean;
  obj_agressao_verbal: boolean;
  obj_agressao_fisica: boolean;
  obj_deseja_rh: boolean;

  // Bloco 7 - Perguntas Abertas
  open_desconforto: string;
  open_melhorar: string;
  open_ocorrencia: string;
  open_observacoes: string;
  open_lider_feedback: string;
  open_segundo_trabalho: string;
}

export interface SignatureData {
  signaturePng: string; // Base64 image
  nomeCompleto: string;
  cpf: string;
  timestamp: string;
  geolocation?: {
    latitude: number;
    longitude: number;
    accuracy: number;
  };
}

export interface EvaluationRecord {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  cargo: string;
  setor: string;
  lider: string;
  matricula: string;
  unidade: string;
  timestamp: string;
  date: string;
  time: string;
  lgpd: LGPDConsent;
  answers: SurveyAnswers;
  signature: SignatureData;
  indicators: Record<string, number>; // 0 to 100 values
  overallScore: number;
  pdfUrl?: string; // Link to simulated Google Drive PDF
  status: "Pendente" | "Completo";
  alertsTriggered: string[]; // List of reasons
}

export interface AccessLog {
  id: string;
  timestamp: string;
  userEmail: string;
  userName: string;
  role: Role;
  action: string;
  details: string;
  ip: string;
}

export interface AlertOccurrence {
  id: string;
  timestamp: string;
  recordId: string;
  userName: string;
  userEmail: string;
  setor: string;
  lider: string;
  reasons: string[];
  status: "Pendente" | "Em Tratamento" | "Resolvido";
  actionPlan?: string;
  assignedHR?: string;
}

export interface EmailLog {
  id: string;
  timestamp: string;
  to: string;
  subject: string;
  body: string;
  sentStatus: boolean;
}

export interface ActionPlan {
  id: string;
  setor: string;
  lider: string;
  title: string;
  description: string;
  status: "Pendente" | "Em Andamento" | "Concluído";
  targetDate: string;
  createdBy: string;
  createdAt: string;
}
