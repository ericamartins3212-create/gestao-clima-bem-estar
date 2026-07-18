import { jsPDF } from "jspdf";
import { EvaluationRecord } from "../types";

export function generateClimaPdf(record: EvaluationRecord, autoDownload: boolean = true): jsPDF {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - (margin * 2);

  // Helper for text alignment and styling
  let currentY = 15;

  const addHeader = (title: string) => {
    // Top primary bar (neutral slate gray)
    doc.setFillColor(30, 41, 59); // slate-800
    doc.rect(margin, currentY, contentWidth, 18, "F");

    // Corporate mock logo on left (shield shape made of paths)
    doc.setFillColor(255, 255, 255);
    doc.rect(margin + 5, currentY + 3, 12, 12, "F");
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text("CLIMA", margin + 6.5, currentY + 11);

    // Title
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.setFont("Helvetica", "bold");
    doc.text(title.toUpperCase(), margin + 22, currentY + 11);

    currentY += 24;
  };

  const drawSectionTitle = (title: string) => {
    doc.setFillColor(241, 245, 249); // slate-100
    doc.rect(margin, currentY, contentWidth, 7, "F");
    
    doc.setDrawColor(203, 213, 225); // slate-300
    doc.setLineWidth(0.3);
    doc.line(margin, currentY, margin + contentWidth, currentY);
    doc.line(margin, currentY + 7, margin + contentWidth, currentY + 7);

    doc.setFont("Helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85); // slate-700
    doc.text(title, margin + 4, currentY + 5);
    
    currentY += 12;
  };

  const drawFooter = () => {
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 15, margin + contentWidth, pageHeight - 15);

    doc.setFont("Helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text("Documento emitido eletronicamente pelo Sistema de Gerenciamento de Clima e Bem-Estar.", margin, pageHeight - 11);
    doc.text("Página 1 de 1", margin + contentWidth - 15, pageHeight - 11);
  };

  // --- PAGE 1: Evaluation Summary & Metadata ---
  addHeader("Laudo Técnico de Avaliação de Clima e Bem-Estar");

  // Employee details card
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(250, 250, 250);
  doc.rect(margin, currentY, contentWidth, 40, "FD");

  doc.setFont("Helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105); // slate-600

  // Grid system inside the details box
  const col1 = margin + 4;
  const col2 = margin + (contentWidth / 2) + 2;

  doc.text("DADOS DO COLABORADOR", col1, currentY + 5);
  doc.text("DADOS DA EMPRESA", col2, currentY + 5);
  
  doc.setDrawColor(203, 213, 225);
  doc.line(col1, currentY + 7, col1 + 50, currentY + 7);
  doc.line(col2, currentY + 7, col2 + 50, currentY + 7);

  doc.setFont("Helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42); // slate-900

  let detailsY = currentY + 12;
  doc.text(`Nome: ${record.userName}`, col1, detailsY);
  doc.text(`Unidade: ${record.unidade}`, col2, detailsY);
  
  detailsY += 5;
  doc.text(`CPF: ${record.signature.cpf}`, col1, detailsY);
  doc.text(`Setor: ${record.setor}`, col2, detailsY);

  detailsY += 5;
  doc.text(`Matrícula: ${record.matricula}`, col1, detailsY);
  doc.text(`Líder Imediato: ${record.lider}`, col2, detailsY);

  detailsY += 5;
  doc.text(`Cargo: ${record.cargo}`, col1, detailsY);
  doc.text(`Data/Hora: ${record.date} às ${record.time}`, col2, detailsY);

  currentY += 46;

  // Indicators Section
  drawSectionTitle("INDICADORES DE CLIMA E BEM-ESTAR (NOTAS DE 0 A 100)");

  // Draw indicators grid (3 cols)
  const indKeys = Object.keys(record.indicators);
  const colWidth = contentWidth / 3;

  doc.setFont("Helvetica", "bold");
  doc.setFontSize(8);

  let tempY = currentY;
  indKeys.forEach((key, index) => {
    const colIndex = index % 3;
    const rowIndex = Math.floor(index / 3);
    const score = record.indicators[key];

    const posX = margin + (colIndex * colWidth);
    const posY = tempY + (rowIndex * 9);

    // Score status colors
    let scoreColor = [16, 185, 129]; // Green
    if (score <= 39) {
      scoreColor = [239, 68, 68]; // Red
    } else if (score <= 69) {
      scoreColor = [245, 158, 11]; // Yellow/Amber
    }

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.rect(posX, posY, colWidth - 2, 7, "FD");

    // Color marker
    doc.setFillColor(scoreColor[0], scoreColor[1], scoreColor[2]);
    doc.rect(posX, posY, 1.5, 7, "F");

    doc.setFont("Helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text(`${key}:`, posX + 4, posY + 4.5);

    doc.setFont("Helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(`${score}/100`, posX + colWidth - 14, posY + 4.5);
  });

  currentY += (Math.ceil(indKeys.length / 3) * 9) + 4;

  // Answers Overview Section
  drawSectionTitle("RESPOSTAS ESPECÍFICAS DE RELEVÂNCIA (ALERTAS DE ASSÉDIO & SEGURANÇA)");

  // 4 rows of key metrics
  doc.setFont("Helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);

  const qList = [
    { text: "Sofreu ou presenciou assédio moral?", val: (record.answers.obj_assedio_moral_sofreu || record.answers.obj_assedio_moral_presenciou) ? "SIM (ALERTA CRÍTICO)" : "NÃO" },
    { text: "Sofreu ou presenciou assédio sexual?", val: (record.answers.obj_assedio_sexual_sofreu || record.answers.obj_assedio_sexual_presenciou) ? "SIM (ALERTA EXTREMO)" : "NÃO" },
    { text: "Sinalizou sofrimento por pressão ou estresse grave?", val: (record.answers.q_psi_estresse >= 4 || record.answers.q_psi_pressao >= 4) ? "SIM" : "NÃO" },
    { text: "Solicitou canal direto de atendimento com RH?", val: record.answers.obj_deseja_rh ? "SIM (REQUISITADO)" : "NÃO" }
  ];

  qList.forEach((q, idx) => {
    const isCritical = q.val.includes("SIM") || q.val.includes("CRÍTICO") || q.val.includes("REQUISITADO");
    doc.setFillColor(idx % 2 === 0 ? 255 : 255, idx % 2 === 0 ? 255 : 255, idx % 2 === 0 ? 255 : 255);
    doc.setDrawColor(241, 245, 249);
    doc.rect(margin, currentY, contentWidth, 6, "F");

    doc.setFont("Helvetica", isCritical ? "bold" : "normal");
    doc.setTextColor(isCritical ? 185 : 51, isCritical ? 28 : 65, isCritical ? 28 : 85);
    doc.text(q.text, margin + 4, currentY + 4);
    doc.text(q.val, margin + contentWidth - 45, currentY + 4);
    currentY += 6.5;
  });

  currentY += 3;

  // Open Feedback Section
  drawSectionTitle("COMENTÁRIOS E FEEDBACKS ABERTOS");
  doc.setFont("Helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);

  const openComments = [
    { label: "O que causa mais desconforto no trabalho?", text: record.answers.open_desconforto || "Nenhum relato inserido." },
    { label: "Sugestões de melhoria do ambiente/clima:", text: record.answers.open_melhorar || "Nenhuma sugestão inserida." },
    { label: "Quem é o seu Líder e o que acha dele?", text: record.answers.open_lider_feedback || "Nenhum feedback relatado." },
    { label: "Possui segundo trabalho ou atividade informal?", text: record.answers.open_segundo_trabalho || "Nenhum relato inserido." },
    { label: "Ocorrência registrada / Desabafo:", text: record.answers.open_ocorrencia || "Nenhuma ocorrência registrada." }
  ];

  openComments.forEach((comm) => {
    doc.setFont("Helvetica", "bold");
    doc.text(comm.label, margin + 4, currentY);
    currentY += 4;
    doc.setFont("Helvetica", "normal");
    const splitText = doc.splitTextToSize(comm.text, contentWidth - 8);
    doc.text(splitText, margin + 4, currentY);
    currentY += (splitText.length * 3.5) + 3;
  });

  // Ensure spacing for signature
  if (currentY > pageHeight - 65) {
    doc.addPage();
    currentY = 15;
    addHeader("Laudo Técnico de Avaliação de Clima e Bem-Estar - Continuação");
  }

  // Signature Block
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.4);
  doc.rect(margin, pageHeight - 62, contentWidth, 43, "FD");

  doc.setFont("Helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text("DECLARAÇÃO E ASSINATURA DIGITAL", margin + 4, pageHeight - 57);

  doc.setFont("Helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  const declarationText = `Declaro que respondi a este questionário de livre e espontânea vontade, aceitando os Termos de Consentimento LGPD previamente apresentados. Confirmo a autenticidade da minha assinatura e concordo com o arquivamento seguro deste laudo técnico sob guarda do SESMT.`;
  const splitDecl = doc.splitTextToSize(declarationText, contentWidth - 80);
  doc.text(splitDecl, margin + 4, pageHeight - 52);

  doc.setFont("Helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(`Nome: ${record.signature.nomeCompleto}`, margin + 4, pageHeight - 34);
  doc.text(`CPF: ${record.signature.cpf}`, margin + 4, pageHeight - 30);
  doc.text(`Data/Hora: ${record.signature.timestamp}`, margin + 4, pageHeight - 26);
  if (record.signature.geolocation) {
    const geo = record.signature.geolocation;
    doc.setFont("Helvetica", "normal");
    doc.text(`Localização: Lat ${geo.latitude.toFixed(5)}, Long ${geo.longitude.toFixed(5)} (Acurácia: ${geo.accuracy.toFixed(1)}m)`, margin + 4, pageHeight - 22);
  }

  // Draw the actual signature image on the right
  if (record.signature.signaturePng && record.signature.signaturePng.startsWith("data:image")) {
    try {
      // Signature container box
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.2);
      doc.rect(margin + contentWidth - 65, pageHeight - 56, 61, 31, "FD");

      doc.addImage(
        record.signature.signaturePng,
        "PNG",
        margin + contentWidth - 63,
        pageHeight - 54,
        57,
        25
      );

      doc.setFont("Helvetica", "bold");
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text("ASSINATURA DIGITAL DO COLABORADOR", margin + contentWidth - 63, pageHeight - 22);
    } catch (e) {
      console.error("Erro ao incluir assinatura no PDF:", e);
      // Fallback text if image render fails
      doc.setFont("Helvetica", "italic");
      doc.text("[Assinado Eletronicamente via Dispositivo]", margin + contentWidth - 55, pageHeight - 38);
    }
  }

  drawFooter();

  if (autoDownload) {
    doc.save(`Clima_${record.date}_${record.userName.replace(/\s+/g, '_')}.pdf`);
  }

  return doc;
}
