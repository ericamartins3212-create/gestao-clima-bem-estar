import React, { useState, useEffect } from "react";
import { ShieldCheck, Info, FileLock2, ClipboardCheck } from "lucide-react";
import { LGPDConsent as LGPDConsentType } from "../types";

interface LGPDConsentProps {
  onAccept: (consent: LGPDConsentType) => void;
  userEmail: string;
}

export default function LGPDConsent({ onAccept, userEmail }: LGPDConsentProps) {
  const [accepted, setAccepted] = useState(false);
  const [ipAddress, setIpAddress] = useState("189.22.41.102");

  useEffect(() => {
    // Generate a semi-realistic IP for mock transparency
    const randomIP = `177.${Math.floor(Math.random() * 200) + 10}.${Math.floor(Math.random() * 254) + 1}.${Math.floor(Math.random() * 254) + 1}`;
    setIpAddress(randomIP);
  }, []);

  const handleProceed = () => {
    if (!accepted) return;

    const consentData: LGPDConsentType = {
      accepted: true,
      timestamp: new Date().toLocaleString("pt-BR"),
      ip: ipAddress,
      version: "v1.2 (Gerenciamento de Clima e Bem-Estar / Julho 2026)"
    };

    onAccept(consentData);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-xl max-w-2xl mx-auto overflow-hidden animate-fade-in" id="lgpd_consent_card">
      {/* Header Banner */}
      <div className="bg-slate-900 text-white p-6 flex items-center gap-4">
        <div className="p-3 bg-slate-800 rounded-xl text-emerald-400">
          <ShieldCheck className="h-7 w-7" />
        </div>
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Termo de Consentimento Livre e Esclarecido</h2>
          <p className="text-xs text-slate-400">Tratamento de Dados sob as Diretrizes da LGPD (Lei nº 13.709/18)</p>
        </div>
      </div>

      <div className="p-8 space-y-6">
        <p className="text-sm text-slate-600 leading-relaxed">
          Como parte das nossas práticas de melhoria contínua, a empresa realiza este mapeamento de clima organizacional, liderança e bem-estar corporativo. A segurança e privacidade dos seus dados são nossa maior prioridade.
        </p>

        {/* Info Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
            <FileLock2 className="h-5 w-5 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">Acesso Altamente Restrito</h4>
              <p className="text-xs text-slate-500 mt-1">
                Suas respostas individuais serão confidenciais e acessadas exclusivamente pela equipe especializada de RH/SESMT e Psicologia do Trabalho.
              </p>
            </div>
          </div>

          <div className="flex gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
            <ClipboardCheck className="h-5 w-5 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">Liderança Consolidada</h4>
              <p className="text-xs text-slate-500 mt-1">
                Os gestores imediatos e a diretoria receberão apenas relatórios estatísticos consolidados e indicadores em grupo (mínimo de 3 respondentes por setor).
              </p>
            </div>
          </div>
        </div>

        {/* Highlights Alert */}
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex gap-3 text-amber-800 text-xs">
          <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Importante sobre Alertas Ativos:</p>
            <p className="leading-relaxed">
              Em caso de preenchimento que indique violações extremas de dignidade (como assédio comprovado, violência verbal ou discriminação ativa), ou caso solicite diretamente a opção de conversar com o RH, um e-mail de alerta reservado será imediatamente enviado ao setor de SESMT para triagem ética e apoio à saúde ocupacional.
            </p>
          </div>
        </div>

        {/* Audit Details */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2 text-[11px] font-mono text-slate-500">
          <div className="flex justify-between">
            <span>Usuário Identificado:</span>
            <span className="text-slate-800 font-medium">{userEmail}</span>
          </div>
          <div className="flex justify-between">
            <span>Endereço IP Registrado:</span>
            <span className="text-slate-800 font-medium">{ipAddress}</span>
          </div>
          <div className="flex justify-between">
            <span>Versão da Política LGPD:</span>
            <span className="text-slate-800 font-medium">v1.2 (Clima e Bem-Estar Compliance)</span>
          </div>
          <div className="flex justify-between">
            <span>Data de Auditoria:</span>
            <span className="text-slate-800 font-medium">{new Date().toLocaleDateString("pt-BR")}</span>
          </div>
        </div>

        {/* Checkbox agreement */}
        <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl hover:bg-slate-50 transition-all border border-transparent hover:border-slate-100">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-1 h-4.5 w-4.5 text-slate-900 border-slate-300 rounded focus:ring-slate-900"
            id="lgpd_agree_checkbox"
          />
          <span className="text-xs text-slate-600 select-none leading-relaxed">
            Estou ciente e <strong>autorizo expressamente</strong> a coleta e o processamento de minhas respostas para fins de mapeamento de clima e melhoria contínua do ambiente laboral.
          </span>
        </label>

        {/* Action Button */}
        <button
          onClick={handleProceed}
          disabled={!accepted}
          className={`w-full py-3.5 rounded-xl text-sm font-medium transition-all flex justify-center items-center gap-2 ${
            accepted
              ? "bg-slate-900 text-white hover:bg-slate-800 shadow-md active:scale-98"
              : "bg-slate-100 text-slate-400 cursor-not-allowed"
          }`}
          id="btn_lgpd_proceed"
        >
          Iniciar Questionário de Clima e Bem-Estar
        </button>
      </div>
    </div>
  );
}
