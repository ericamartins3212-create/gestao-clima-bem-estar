import { SurveyAnswers, TrafficLight } from "../types";

export interface IndicatorScore {
  name: string;
  score: number;
  color: TrafficLight;
}

// Map 1-5 scale to 0-100
export const normalScore = (val: number): number => {
  return Math.max(0, Math.min(100, (val - 1) * 25));
};

// Map 1-5 scale to 0-100 where 1 is best (100) and 5 is worst (0)
export const inverseScore = (val: number): number => {
  return Math.max(0, Math.min(100, (5 - val) * 25));
};

export function getTrafficLight(score: number): TrafficLight {
  if (score <= 39) return TrafficLight.Red;
  if (score <= 69) return TrafficLight.Yellow;
  return TrafficLight.Green;
}

export function getTrafficLightColorClass(light: TrafficLight): string {
  switch (light) {
    case TrafficLight.Red:
      return "text-red-600 bg-red-50 border-red-200";
    case TrafficLight.Yellow:
      return "text-amber-600 bg-amber-50 border-amber-200";
    case TrafficLight.Green:
      return "text-emerald-600 bg-emerald-50 border-emerald-200";
  }
}

export function getTrafficLightBgClass(light: TrafficLight): string {
  switch (light) {
    case TrafficLight.Red:
      return "bg-red-500";
    case TrafficLight.Yellow:
      return "bg-amber-500";
    case TrafficLight.Green:
      return "bg-emerald-500";
  }
}

export function calculateIndicators(answers: SurveyAnswers): Record<string, number> {
  const scores: Record<string, number> = {};

  // 1. Comunicação
  // Meu gestor escuta sugestões (q_lid_sugestoes), recebe feedback (q_lid_feedback), comunica prioridades (q_lid_prioridades), posso conversar (q_lid_conversar)
  const comunicaoSum = 
    normalScore(answers.q_lid_sugestoes) +
    normalScore(answers.q_lid_feedback) +
    normalScore(answers.q_lid_prioridades) +
    normalScore(answers.q_lid_conversar);
  scores["Comunicação"] = Math.round(comunicaoSum / 4);

  // 2. Organização
  // Sei exatamente minhas atividades (q_org_atividades), orientação suficiente (q_org_orientacao), carga de trabalho adequada (q_org_carga), consigo cumprir (q_org_cumprir), recursos suficientes (q_org_recursos)
  const organizacaoSum =
    normalScore(answers.q_org_atividades) +
    normalScore(answers.q_org_orientacao) +
    normalScore(answers.q_org_carga) +
    normalScore(answers.q_org_cumprir) +
    normalScore(answers.q_org_recursos);
  scores["Organização"] = Math.round(organizacaoSum / 5);

  // 3. Gestão / Liderança
  // trata com respeito (q_lid_respeito), resolve conflitos (q_lid_conflitos), reconhece resultados (q_lid_resultados), confio decisões (q_lid_decisoes), incentiva desenvolvimento (q_lid_desenvolvimento)
  const gestaoSum =
    normalScore(answers.q_lid_respeito) +
    normalScore(answers.q_lid_conflitos) +
    normalScore(answers.q_lid_resultados) +
    normalScore(answers.q_lid_decisoes) +
    normalScore(answers.q_lid_desenvolvimento);
  scores["Gestão"] = Math.round(gestaoSum / 5);

  // 4. Respeito
  // existe respeito entre colegas (q_rel_respeito), presenciou desrespeito (q_rel_desrespeito_pres - negative), tratado com dignidade (q_seg_dignidade), nunca humilhação (q_seg_nunca_humilhacao), nunca ameaças (q_seg_nunca_ameacas), nunca discriminação (q_seg_nunca_discriminacao)
  const respeitoSum =
    normalScore(answers.q_rel_respeito) +
    inverseScore(answers.q_rel_desrespeito_pres) +
    normalScore(answers.q_seg_dignidade) +
    normalScore(answers.q_seg_nunca_humilhacao) +
    normalScore(answers.q_seg_nunca_ameacas) +
    normalScore(answers.q_seg_nunca_discriminacao);
  scores["Respeito"] = Math.round(respeitoSum / 6);

  // 5. Relacionamento
  // respeito (q_rel_respeito), trabalho equipe (q_rel_equipe), pedir ajuda (q_rel_ajuda), conflitos frequentes (q_rel_conflitos_freq - negative)
  const relacionamentoSum =
    normalScore(answers.q_rel_respeito) +
    normalScore(answers.q_rel_equipe) +
    normalScore(answers.q_rel_ajuda) +
    inverseScore(answers.q_rel_conflitos_freq);
  scores["Relacionamento"] = Math.round(relacionamentoSum / 4);

  // 6. Segurança Psicológica
  // falar problemas (q_seg_falar_problema), discordar gestor (q_seg_discordar), tratado com dignidade (q_seg_dignidade), nunca humilhação (q_seg_nunca_humilhacao), nunca ameaças (q_seg_nunca_ameacas), nunca discriminação (q_seg_nunca_discriminacao)
  const segPsicologicaSum =
    normalScore(answers.q_seg_falar_problema) +
    normalScore(answers.q_seg_discordar) +
    normalScore(answers.q_seg_dignidade) +
    normalScore(answers.q_seg_nunca_humilhacao) +
    normalScore(answers.q_seg_nunca_ameacas) +
    normalScore(answers.q_seg_nunca_discriminacao);
  scores["Segurança Psicológica"] = Math.round(segPsicologicaSum / 6);

  // 7. Sobrecarga
  // carga de trabalho adequada (q_org_carga - wait, standard is normal, but for Sobrecarga let's count inverse to see if they are overloaded!)
  // excesso de pressão (q_psi_pressao - negative is 100 for no pressure. For Sobrecarga we want to measure lack of overload, or 100 = safe / no overload!)
  // So a high score (100) means "Excellent / No Overload". Let's use:
  // q_org_carga (normal: high is good) + q_org_cumprir (normal: high is good) + q_psi_pressao (inverse: low pressure is good) + q_psi_descansar (inverse of q_psi_descansar, wait: q_psi_descansar says "Tenho dificuldade para descansar" which is negative, so inverseScore means "No difficulty" is good).
  const sobrecargaSum =
    normalScore(answers.q_org_carga) +
    normalScore(answers.q_org_cumprir) +
    inverseScore(answers.q_psi_pressao) +
    inverseScore(answers.q_psi_descansar);
  scores["Sobrecarga"] = Math.round(sobrecargaSum / 4); // high score = low overload (favorable)

  // 8. Estresse
  // High score = low stress (favorable).
  // estresse constante (q_psi_estresse - negative), medo de errar (q_psi_medo_errar - negative), saude emocional afetada (q_psi_saude_emocional - negative)
  const estresseSum =
    inverseScore(answers.q_psi_estresse) +
    inverseScore(answers.q_psi_medo_errar) +
    inverseScore(answers.q_psi_saude_emocional);
  scores["Estresse"] = Math.round(estresseSum / 3);

  // 9. Saúde Mental
  // High score = good emotional health.
  // estresse constante (inverse), dificuldade descansar (inverse), saude emocional afetada (inverse), equilibrio vida trabalho (normal)
  const saudeMentalSum =
    inverseScore(answers.q_psi_estresse) +
    inverseScore(answers.q_psi_descansar) +
    inverseScore(answers.q_psi_saude_emocional) +
    normalScore(answers.q_psi_equilibrio_vida);
  scores["Saúde Mental"] = Math.round(saudeMentalSum / 4);

  // 10. Assédio
  // Measure absence of harassment/humiliation (high is best/favorable, meaning no harassment)
  // obj_assedio_moral_sofreu (false is good: 100, true is bad: 0), etc.
  // Also we can look at block 5 never_humilhacao, never_ameacas, never_discriminacao.
  const assedioSub1 = answers.obj_assedio_moral_sofreu ? 0 : 100;
  const assedioSub2 = answers.obj_assedio_moral_presenciou ? 0 : 100;
  const assedioSub3 = answers.obj_assedio_sexual_sofreu ? 0 : 100;
  const assedioSub4 = answers.obj_assedio_sexual_presenciou ? 0 : 100;
  const assedioSub5 = answers.obj_discriminacao ? 0 : 100;
  const assedioSub6 = answers.obj_ameaca ? 0 : 100;
  const assedioSub7 = answers.obj_agressao_verbal ? 0 : 100;
  const assedioSub8 = answers.obj_agressao_fisica ? 0 : 100;
  const assedioSub9 = normalScore(answers.q_seg_nunca_humilhacao);
  const assedioSub10 = normalScore(answers.q_seg_nunca_ameacas);

  const assedioSum =
    assedioSub1 + assedioSub2 + assedioSub3 + assedioSub4 +
    assedioSub5 + assedioSub6 + assedioSub7 + assedioSub8 +
    assedioSub9 + assedioSub10;
  scores["Assédio"] = Math.round(assedioSum / 10); // High score means safe environment (no harassment)

  // 11. Engajamento
  // atividades (normal), incentiva desenvolvimento (normal), reconhece resultados (normal), autonomia (normal)
  const engajamentoSum =
    normalScore(answers.q_org_atividades) +
    normalScore(answers.q_lid_desenvolvimento) +
    normalScore(answers.q_lid_resultados) +
    normalScore(answers.q_psi_autonomia);
  scores["Engajamento"] = Math.round(engajamentoSum / 4);

  // 12. Autonomia
  // autonomia (normal), discordar gestor (normal)
  const autonomiaSum =
    normalScore(answers.q_psi_autonomia) +
    normalScore(answers.q_seg_discordar);
  scores["Autonomia"] = Math.round(autonomiaSum / 2);

  return scores;
}

export function calculateOverallScore(indicators: Record<string, number>): number {
  const keys = Object.keys(indicators);
  if (keys.length === 0) return 0;
  const sum = keys.reduce((acc, k) => acc + indicators[k], 0);
  return Math.round(sum / keys.length);
}

export function checkAlerts(answers: SurveyAnswers, indicators: Record<string, number>): string[] {
  const alerts: string[] = [];

  // Assédio, Humilhação, Ameaça, Discriminação
  if (answers.obj_assedio_moral_sofreu) {
    alerts.push("Sofreu Assédio Moral");
  }
  if (answers.obj_assedio_sexual_sofreu) {
    alerts.push("Sofreu Assédio Sexual");
  }
  if (answers.obj_discriminacao) {
    alerts.push("Sofreu Discriminação");
  }
  if (answers.obj_ameaca) {
    alerts.push("Sofreu Ameaça");
  }
  if (answers.obj_agressao_verbal) {
    alerts.push("Sofreu Agressão Verbal");
  }
  if (answers.obj_agressao_fisica) {
    alerts.push("Sofreu Agressão Física");
  }

  // From block 5 questions: if score is below 2 (Raramente ou Nunca for "Nunca sofri humilhação/ameaças/discriminação" implies they suffered it)
  // q_seg_nunca_humilhacao <= 2
  if (answers.q_seg_nunca_humilhacao <= 2) {
    alerts.push("Sinalizou sofrer Humilhação frequente (Bloco 5)");
  }
  if (answers.q_seg_nunca_ameacas <= 2) {
    alerts.push("Sinalizou sofrer Ameaças frequentes (Bloco 5)");
  }
  if (answers.q_seg_nunca_discriminacao <= 2) {
    alerts.push("Sinalizou sofrer Discriminação frequente (Bloco 5)");
  }

  // Indicator below 40
  Object.entries(indicators).forEach(([name, score]) => {
    if (score < 40) {
      alerts.push(`Indicador de ${name} Crítico (Nota: ${score})`);
    }
  });

  // Solicitação do RH
  if (answers.obj_deseja_rh) {
    alerts.push("Colaborador solicitou atendimento do RH");
  }

  return alerts;
}
