import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { google } from "googleapis";
import dotenv from "dotenv";

// Carregar variáveis de ambiente e forçar override das variáveis do sistema
dotenv.config({ override: true });

// In-memory store para avaliações submetidas nesta sessão (além do localStorage do cliente)
interface EvaluationRecord {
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
  lgpd: {
    accepted: boolean;
    timestamp: string;
    ip: string;
    version: string;
  };
  answers: any;
  signature: {
    signaturePng: string;
    nomeCompleto: string;
    cpf: string;
    timestamp: string;
    geolocation?: {
      latitude: number;
      longitude: number;
      accuracy: number;
    };
  };
  indicators: any;
  overallScore: number;
  pdfUrl: string;
  status: string;
  alertsTriggered: string[];
}

let sessionEvaluations: EvaluationRecord[] = [];

// Função auxiliar para sanitizar as variáveis de ambiente (remove aspas, espaços extras e quebras de linha)
function cleanEnvVar(val: string | undefined): string {
  if (!val) return "";
  return val.trim().replace(/^['"]|['"]$/g, "");
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware para lidar com JSON (com limite aumentado para assinaturas e imagens em Base64)
  app.use(express.json({ limit: "20mb" }));
  app.use(express.urlencoded({ limit: "20mb", extended: true }));

  // Helper para obter cliente do Google Sheets
  function getSheetsClient() {
    const serviceAccountEmail = cleanEnvVar(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL);
    const privateKeyRaw = process.env.GOOGLE_PRIVATE_KEY;

    // Método 1: Conta de Serviço (Altamente recomendado para servidores)
    if (serviceAccountEmail && privateKeyRaw) {
      console.log("Utilizando Conta de Serviço para autenticação no Google Sheets.");
      const privateKey = privateKeyRaw.trim().replace(/^['"]|['"]$/g, "").replace(/\\n/g, "\n");
      const auth = new google.auth.JWT({
        email: serviceAccountEmail,
        key: privateKey,
        scopes: ["https://www.googleapis.com/auth/spreadsheets"]
      });
      return google.sheets({ version: "v4", auth });
    }

    const clientId = cleanEnvVar(process.env.GOOGLE_CLIENT_ID);
    const clientSecret = cleanEnvVar(process.env.GOOGLE_CLIENT_SECRET);
    const refreshToken = cleanEnvVar(process.env.GOOGLE_REFRESH_TOKEN);

    // Método 2: OAuth2 com Refresh Token
    if (clientId && clientSecret && refreshToken) {
      console.log("Utilizando credenciais OAuth2 para autenticação no Google Sheets.");
      const oauth2Client = new google.auth.OAuth2(
        clientId,
        clientSecret,
        process.env.APP_URL ? `${process.env.APP_URL}/api/auth/google/callback` : `http://localhost:${PORT}/api/auth/google/callback`
      );

      oauth2Client.setCredentials({
        refresh_token: refreshToken,
      });

      return google.sheets({ version: "v4", auth: oauth2Client });
    }

    return null;
  }

  // --- ROTAS DE AUTENTICAÇÃO GOOGLE OAUTH2 (Ferramenta para obter o Refresh Token) ---

  // 1. Rota para iniciar o login OAuth com o Google
  app.get("/api/auth/google", (req, res) => {
    const clientId = cleanEnvVar(process.env.GOOGLE_CLIENT_ID);
    const clientSecret = cleanEnvVar(process.env.GOOGLE_CLIENT_SECRET);

    console.log("[OAuth] Iniciando fluxo de autorização com o Google.");
    console.log(`[OAuth] Client ID carregado: "${clientId}" (Tamanho: ${clientId.length} caracteres)`);
    console.log(`[OAuth] Client Secret carregado: "${clientSecret ? '***' : 'NÃO DEFINIDO'}" (Tamanho: ${clientSecret.length} caracteres)`);

    if (!clientId || !clientSecret) {
      return res.status(400).send(`
        <html>
          <body style="font-family: sans-serif; padding: 40px; background: #f8fafc; color: #1e293b;">
            <div style="max-width: 600px; margin: 0 auto; background: white; padding: 30px; border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);">
              <h2 style="color: #ef4444; margin-top: 0;">Configuração Incompleta</h2>
              <p>Você precisa definir as seguintes variáveis de ambiente no seu arquivo <strong>.env</strong> para usar o fluxo OAuth:</p>
              <pre style="background: #f1f5f9; padding: 15px; border-radius: 8px; font-family: monospace; font-size: 13px;">
GOOGLE_CLIENT_ID="seu_client_id_aqui"
GOOGLE_CLIENT_SECRET="seu_client_secret_aqui"
              </pre>
              <p style="font-size: 14px; color: #64748b;">Insira essas chaves e tente novamente!</p>
            </div>
          </body>
        </html>
      `);
    }

    const redirectUri = process.env.APP_URL 
      ? `${cleanEnvVar(process.env.APP_URL)}/api/auth/google/callback` 
      : `http://localhost:${PORT}/api/auth/google/callback`;

    console.log(`[OAuth] Redirect URI definida como: "${redirectUri}"`);

    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);

    // Gerar URL de consentimento solicitando acesso offline (para receber o Refresh Token)
    const authorizeUrl = oauth2Client.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: ["https://www.googleapis.com/auth/spreadsheets"],
    });

    console.log(`[OAuth] Redirecionando usuário para Google Auth: ${authorizeUrl}`);
    res.redirect(authorizeUrl);
  });

  // 2. Callback do OAuth Google que recebe o código e exibe o Refresh Token na tela
  app.get("/api/auth/google/callback", async (req, res) => {
    const code = req.query.code as string;
    const clientId = cleanEnvVar(process.env.GOOGLE_CLIENT_ID);
    const clientSecret = cleanEnvVar(process.env.GOOGLE_CLIENT_SECRET);

    if (!code) {
      return res.status(400).send("Código de autorização ausente.");
    }

    const redirectUri = process.env.APP_URL 
      ? `${cleanEnvVar(process.env.APP_URL)}/api/auth/google/callback` 
      : `http://localhost:${PORT}/api/auth/google/callback`;

    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);

    try {
      const { tokens } = await oauth2Client.getToken(code);
      const refreshToken = tokens.refresh_token;

      if (!refreshToken) {
        return res.status(400).send(`
          <html>
            <body style="font-family: sans-serif; padding: 40px; background: #f8fafc; color: #1e293b;">
              <div style="max-width: 600px; margin: 0 auto; background: white; padding: 30px; border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);">
                <h2 style="color: #eab308; margin-top: 0;">Atenção</h2>
                <p>O Google não retornou um <strong>Refresh Token</strong> desta vez.</p>
                <p>Isso geralmente acontece porque você já autorizou este aplicativo anteriormente. Para forçar o Google a gerar um novo Refresh Token, você deve revogar o acesso do app nas configurações da sua Conta do Google ou tentar clicar no botão abaixo para tentar novamente forçando a tela de consentimento:</p>
                <a href="/api/auth/google" style="display: inline-block; padding: 10px 20px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px; font-weight: bold; margin-top: 15px;">Refazer Autorização</a>
              </div>
            </body>
          </html>
        `);
      }

      res.send(`
        <html>
          <body style="font-family: sans-serif; padding: 40px; background: #f8fafc; color: #1e293b;">
            <div style="max-width: 600px; margin: 0 auto; background: white; padding: 30px; border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);">
              <h2 style="color: #10b981; margin-top: 0;">🎉 Autenticação Concluída com Sucesso!</h2>
              <p>Copie o <strong>Refresh Token</strong> abaixo e adicione-o ao seu arquivo <strong>.env</strong>:</p>
              
              <div style="background: #f1f5f9; padding: 15px; border-radius: 8px; font-family: monospace; font-size: 13px; word-break: break-all; border: 1px solid #cbd5e1; margin: 15px 0; user-select: all;">
                ${refreshToken}
              </div>

              <p style="font-size: 14px; color: #475569;">Adicione esta linha no seu arquivo <strong>.env</strong>:</p>
              <pre style="background: #1e293b; color: #38bdf8; padding: 12px; border-radius: 6px; font-family: monospace; font-size: 12px;">
GOOGLE_REFRESH_TOKEN="${refreshToken}"
              </pre>
              
              <p style="font-size: 13px; color: #64748b;">Depois de colar essa variável no seu arquivo .env, reinicie o servidor e o sistema estará totalmente sincronizado com o Google Sheets!</p>
              <a href="/" style="display: inline-block; margin-top: 10px; color: #2563eb; font-weight: 500; text-decoration: none;">← Voltar ao Sistema</a>
            </div>
          </body>
        </html>
      `);
    } catch (err: any) {
      console.error("Erro ao obter tokens:", err);
      res.status(500).send("Erro interno ao obter tokens do Google: " + err.message);
    }
  });


  // --- ROTAS DA API ---

  // Rota para fazer login a partir da aba 'Senhas' no Google Sheets
  app.post("/api/login-sheet", async (req, res) => {
    const { cpf, senha } = req.body;

    if (!cpf || !senha) {
      return res.status(400).json({ success: false, message: "CPF e Senha são obrigatórios." });
    }

    const cleanCpf = cpf.toString().replace(/\D/g, "");
    const trimmedSenha = senha.toString().trim();

    // Fallback local caso o Google Sheets não esteja conectado ou ocorra um erro
    const localFallbackUsers = [
      {
        id: "local-erica",
        name: "Erica Antonieta",
        email: "ericamartins3212@gmail.com",
        role: "RH/SESMT",
        cargo: "RH",
        setor: "Recursos Humanos",
        matricula: "383650",
        unidade: "Matriz",
        cpf: "38365097842",
        senha: "1010"
      }
    ];

    const sheets = getSheetsClient();
    const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;

    if (!sheets || !spreadsheetId) {
      console.log("[Auth-Sheets] Google Sheets não configurado. Tentando autenticação local...");
      const match = localFallbackUsers.find(
        (u) => u.cpf.replace(/\D/g, "") === cleanCpf && u.senha === trimmedSenha
      );

      if (match) {
        return res.json({
          success: true,
          user: {
            id: match.id,
            name: match.name,
            email: match.email,
            role: match.role,
            cargo: match.cargo,
            setor: match.setor,
            matricula: match.matricula,
            unidade: match.unidade
          },
          message: "Autenticação local realizada com sucesso (Sheets não configurado)."
        });
      }

      return res.status(401).json({
        success: false,
        message: "Google Sheets não está configurado e as credenciais não correspondem ao usuário de teste local."
      });
    }

    try {
      console.log(`[Auth-Sheets] Buscando credenciais na aba 'Senhas' do Google Sheets...`);
      
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: "Senhas!A2:E100", // Lê Nome, CPF, Senha, Tipo
      });

      const rows = response.data.values;

      if (!rows || rows.length === 0) {
        console.log("[Auth-Sheets] Nenhuma linha encontrada na aba 'Senhas'.");
        // Tenta fallback local
        const match = localFallbackUsers.find(
          (u) => u.cpf.replace(/\D/g, "") === cleanCpf && u.senha === trimmedSenha
        );
        if (match) {
          return res.json({
            success: true,
            user: {
              id: match.id,
              name: match.name,
              email: match.email,
              role: match.role,
              cargo: match.cargo,
              setor: match.setor,
              matricula: match.matricula,
              unidade: match.unidade
            },
            message: "Autenticação local realizada com sucesso (aba 'Senhas' vazia)."
          });
        }

        return res.status(404).json({
          success: false,
          message: "A aba 'Senhas' na planilha está vazia ou não possui colaboradores cadastrados."
        });
      }

      // Procura o usuário que bate CPF e Senha
      let foundUserRow: any = null;

      for (const row of rows) {
        const rowNome = row[0] ? row[0].toString().trim() : "";
        const rowCpf = row[1] ? row[1].toString().replace(/\D/g, "") : "";
        const rowSenha = row[2] ? row[2].toString().trim() : "";
        const rowTipo = row[3] ? row[3].toString().trim() : "";

        if (rowCpf === cleanCpf && rowSenha === trimmedSenha) {
          foundUserRow = { name: rowNome, cpf: rowCpf, roleText: rowTipo };
          break;
        }
      }

      if (foundUserRow) {
        // Mapear o Tipo para os Roles definidos no frontend
        let mappedRole = "Colaborador"; // Padrão
        const typeUpper = foundUserRow.roleText.toUpperCase();

        if (typeUpper.includes("RH") || typeUpper.includes("SESMT")) {
          mappedRole = "RH/SESMT";
        } else if (typeUpper.includes("GESTOR") || typeUpper.includes("LIDER") || typeUpper.includes("LÍDER") || typeUpper.includes("GERENTE")) {
          mappedRole = "Gestor";
        } else if (typeUpper.includes("DIRETOR") || typeUpper.includes("DIRETORIA") || typeUpper.includes("DONO")) {
          mappedRole = "Diretoria";
        } else {
          mappedRole = "Colaborador";
        }

        console.log(`[Auth-Sheets] Usuário autenticado com sucesso: ${foundUserRow.name} (${mappedRole})`);

        return res.json({
          success: true,
          user: {
            id: "sheet-user-" + cleanCpf,
            name: foundUserRow.name,
            email: `${foundUserRow.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, ".")}@empresa.com`,
            role: mappedRole,
            cargo: foundUserRow.roleText || "Colaborador",
            setor: "Operações",
            matricula: cleanCpf.substring(0, 6),
            unidade: "Matriz"
          }
        });
      }

      // Se não achou na planilha, tenta o fallback local da Erica
      const match = localFallbackUsers.find(
        (u) => u.cpf.replace(/\D/g, "") === cleanCpf && u.senha === trimmedSenha
      );
      if (match) {
        return res.json({
          success: true,
          user: {
            id: match.id,
            name: match.name,
            email: match.email,
            role: match.role,
            cargo: match.cargo,
            setor: match.setor,
            matricula: match.matricula,
            unidade: match.unidade
          },
          message: "Autenticação local realizada com sucesso."
        });
      }

      return res.status(401).json({
        success: false,
        message: "CPF ou Senha incorretos. Verifique os dados digitados."
      });

    } catch (err: any) {
      console.error("[Auth-Sheets] Erro ao consultar a aba 'Senhas' no Google Sheets:", err);

      // Tenta o fallback local se der erro de API (ex: se a aba não existir)
      const match = localFallbackUsers.find(
        (u) => u.cpf.replace(/\D/g, "") === cleanCpf && u.senha === trimmedSenha
      );
      if (match) {
        return res.json({
          success: true,
          user: {
            id: match.id,
            name: match.name,
            email: match.email,
            role: match.role,
            cargo: match.cargo,
            setor: match.setor,
            matricula: match.matricula,
            unidade: match.unidade
          },
          message: "Autenticação de fallback realizada (Erro na API do Google Sheets)."
        });
      }

      return res.status(500).json({
        success: false,
        message: "Erro ao conectar com a planilha de senhas. Verifique se a aba 'Senhas' existe e está formatada corretamente."
      });
    }
  });

  // Listar todas as avaliações (mescla dados locais com dados criados na sessão)
  app.get("/api/evaluations", (req, res) => {
    res.json(sessionEvaluations);
  });

  // Retornar as configurações do Sheets atual
  app.get("/api/config", (req, res) => {
    const isConfigured = !!getSheetsClient();
    res.json({
      googleSheetsConfigured: isConfigured,
      spreadsheetId: process.env.GOOGLE_SPREADSHEET_ID || "Não configurado",
      method: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ? "Conta de Serviço" : "OAuth2"
    });
  });

  // Receber uma nova submissão de avaliação de clima e sincronizar com Google Sheets
  app.post("/api/submit-evaluation", async (req, res) => {
    const record: EvaluationRecord = req.body;
    
    if (!record || !record.id) {
      return res.status(400).json({ error: "Registro inválido" });
    }

    // Salvar em memória na sessão
    sessionEvaluations = [record, ...sessionEvaluations];

    const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
    const sheets = getSheetsClient();

    if (!sheets || !spreadsheetId) {
      console.log("Google Sheets não está configurado para gravação real.");
      return res.json({
        success: true,
        googleSheetsSynced: false,
        message: "Avaliação gravada localmente com sucesso! Para sincronizar em tempo real com o Google Sheets mestre, configure as chaves no arquivo .env."
      });
    }

    try {
      console.log(`Iniciando sincronização real com Google Sheets para ${record.userName}...`);
      
      // Obter os nomes das abas da planilha para escolher a aba "Respostas" ou similar de forma inteligente
      let targetSheetName = "Respostas";
      try {
        const spreadsheet = await sheets.spreadsheets.get({ spreadsheetId });
        const sheetNames = spreadsheet.data.sheets?.map(s => s.properties?.title || "") || [];
        if (sheetNames.length > 0) {
          const matched = sheetNames.find(name => {
            const n = name.toLowerCase();
            return n.includes("resposta") || n.includes("mestra") || n.includes("survey") || n.includes("clima");
          });
          if (matched) {
            targetSheetName = matched;
            console.log(`[Google-Sheets] Aba correspondente encontrada: "${targetSheetName}"`);
          }
        }
      } catch (metaErr) {
        console.warn("[Google-Sheets] Não foi possível ler as abas da planilha. Usando fallback 'Respostas':", metaErr);
      }

      // Formatando a geolocalização se existir
      let geoStr = "Não Informado";
      if (record.signature?.geolocation?.latitude) {
        const { latitude, longitude, accuracy } = record.signature.geolocation;
        geoStr = `Lat: ${latitude.toFixed(6)}, Lng: ${longitude.toFixed(6)} (${accuracy ? Math.round(accuracy) : '?'}m)`;
      } else if (record.signature?.geolocation) {
        geoStr = "Recusada/Não autorizado";
      }

      // Gerar URL absoluto para o laudo em PDF para ser clicável diretamente na planilha
      const host = req.get("host") || "localhost:3000";
      const protocol = req.headers["x-forwarded-proto"] === "https" ? "https" : "http";
      const baseUrl = process.env.APP_URL ? cleanEnvVar(process.env.APP_URL) : `${protocol}://${host}`;
      const fullPdfUrl = record.pdfUrl ? (record.pdfUrl.startsWith("http") ? record.pdfUrl : `${baseUrl}${record.pdfUrl}`) : "";

      // Preparar os dados exatos para inserir na planilha correspondendo às 27 colunas (A a AA)
      const values = [
        [
          `${record.date || ""} ${record.time || ""}`.trim(),             // A: Data/Horas
          record.matricula || "",                                          // B: Matrícula
          record.userName || "",                                           // C: Colaborador
          record.setor || "",                                              // D: Setor
          record.lider || "",                                              // E: Líder Imediato
          record.signature?.cpf || "",                                     // F: CPF
          geoStr,                                                          // G: Geolocalização
          record.signature?.nomeCompleto || "Assinado Eletronicamente",     // H: Assinatura
          record.indicators?.["Comunicação"] ?? "",                        // I: Comunicação
          record.indicators?.["Organização"] ?? "",                        // J: Organização
          record.indicators?.["Gestão"] ?? "",                             // K: Gestão
          record.indicators?.["Respeito"] ?? "",                            // L: Respeito
          record.indicators?.["Relacionamento"] ?? "",                     // M: Relacionamento
          record.indicators?.["Segurança Psicológica"] ?? "",               // N: Segurança Psicológica
          record.indicators?.["Sobrecarga"] ?? "",                         // O: Sobrecarga
          record.indicators?.["Estresse"] ?? "",                           // P: Estresse
          record.indicators?.["Saúde Mental"] ?? "",                       // Q: Saúde Mental
          record.indicators?.["Assédio"] ?? "",                            // R: Assédio
          record.indicators?.["Engajamento"] ?? "",                        // S: Engajamento
          record.indicators?.["Autonomia"] ?? "",                          // T: Autonomia
          record.answers?.open_desconforto || "",                          // U: O que causa
          record.answers?.open_melhorar || "",                             // V: Sugestões
          record.answers?.open_lider_feedback || "",                       // W: Quem é seu
          record.answers?.open_segundo_trabalho || "",                     // X: Possui segundo trabalho
          record.answers?.open_ocorrencia || "",                           // Y: Ocorrência
          record.answers?.open_observacoes || "",                          // Z: Observação
          fullPdfUrl                                                       // AA: URL do PDF / PDI
        ]
      ];

      // Tenta anexar na planilha
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: `${targetSheetName}!A:AA`, // Sincroniza todas as 27 colunas na aba correta
        valueInputOption: "RAW",
        requestBody: {
          values
        }
      });

      console.log(`Sincronização real com o Google Sheets (${targetSheetName}) concluída com sucesso!`);
      return res.json({
        success: true,
        googleSheetsSynced: true,
        message: `Sincronizado com sucesso com a Planilha Mestre (Aba: ${targetSheetName}, ID: ${spreadsheetId})!`
      });

    } catch (err: any) {
      console.error("Erro ao gravar dados no Google Sheets:", err);
      return res.status(500).json({
        success: true, // Retornamos success true para a experiência do usuário continuar funcionando localmente
        googleSheetsSynced: false,
        error: err.message,
        message: "Salvo localmente no navegador, mas ocorreu um erro ao gravar no Google Sheets: " + err.message
      });
    }
  });

  // Apagar uma resposta de avaliação (na memória e no Google Sheets se configurado)
  app.delete("/api/evaluations/:id", async (req, res) => {
    const { id } = req.params;
    console.log(`[Delete-Evaluation] Recebida requisição para apagar avaliação ID: ${id}`);

    // Buscar o registro na lista
    const index = sessionEvaluations.findIndex((e) => e.id === id);
    if (index === -1) {
      return res.status(404).json({ success: false, message: "Avaliação não encontrada no banco de dados." });
    }

    const recordToDelete = sessionEvaluations[index];

    // Remover da memória local do servidor
    sessionEvaluations.splice(index, 1);

    const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
    const sheets = getSheetsClient();

    if (!sheets || !spreadsheetId) {
      console.log("[Delete-Evaluation] Google Sheets não configurado. Apagado apenas na memória do servidor.");
      return res.json({
        success: true,
        googleSheetsSynced: false,
        message: "Resposta apagada com sucesso do servidor (Google Sheets não está configurado)."
      });
    }

    try {
      console.log(`[Delete-Evaluation] Iniciando exclusão no Google Sheets para ${recordToDelete.userName}...`);

      // Obter ID da aba correspondente
      let targetSheetId = 0;
      let targetSheetName = "Respostas";
      try {
        const spreadsheet = await sheets.spreadsheets.get({ spreadsheetId });
        const matchedSheet = spreadsheet.data.sheets?.find(s => {
          const name = (s.properties?.title || "").toLowerCase();
          return name.includes("resposta") || name.includes("mestra") || name.includes("survey") || name.includes("clima");
        });
        if (matchedSheet) {
          targetSheetId = matchedSheet.properties?.sheetId ?? 0;
          targetSheetName = matchedSheet.properties?.title || "Respostas";
          console.log(`[Delete-Evaluation] Aba correspondente encontrada: "${targetSheetName}" (ID: ${targetSheetId})`);
        }
      } catch (metaErr) {
        console.warn("[Delete-Evaluation] Não foi possível obter metadados das abas. Usando aba 'Respostas' com ID 0:", metaErr);
      }

      // Buscar todas as linhas para localizar a correta
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: `${targetSheetName}!A:AA`,
      });

      const rows = response.data.values || [];
      let foundRowIndex = -1;
      const targetCpf = recordToDelete.signature?.cpf || "";
      const targetMatricula = recordToDelete.matricula || "";
      const targetDate = recordToDelete.date || "";
      const targetName = recordToDelete.userName || "";

      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const rowDateTime = row[0] ? row[0].toString().trim() : "";
        const rowMatricula = row[1] ? row[1].toString().trim() : "";
        const rowNome = row[2] ? row[2].toString().trim() : "";
        const rowCpf = row[5] ? row[5].toString().replace(/\D/g, "") : "";

        const matchesCpf = targetCpf && rowCpf === targetCpf.replace(/\D/g, "");
        const matchesMatricula = targetMatricula && rowMatricula === targetMatricula;
        const matchesName = targetName && rowNome.toLowerCase() === targetName.toLowerCase();
        const matchesDate = targetDate && rowDateTime.includes(targetDate);

        if ((matchesCpf || matchesMatricula || matchesName) && matchesDate) {
          foundRowIndex = i + 1; // Linha correspondente (1-indexed)
          break;
        }
      }

      if (foundRowIndex !== -1) {
        console.log(`[Delete-Evaluation] Linha ${foundRowIndex} correspondente encontrada. Excluindo do Google Sheets...`);
        
        await sheets.spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: {
            requests: [
              {
                deleteDimension: {
                  range: {
                    sheetId: targetSheetId,
                    dimension: "ROWS",
                    startIndex: foundRowIndex - 1, // 0-indexed inclusive
                    endIndex: foundRowIndex        // 0-indexed exclusive
                  }
                }
              }
            ]
          }
        });

        console.log(`[Delete-Evaluation] Linha ${foundRowIndex} excluída com sucesso do Google Sheets.`);
        return res.json({
          success: true,
          googleSheetsSynced: true,
          message: `Resposta de ${recordToDelete.userName} apagada com sucesso do servidor e do Google Sheets!`
        });
      } else {
        console.warn("[Delete-Evaluation] Nenhuma linha correspondente encontrada na planilha.");
        return res.json({
          success: true,
          googleSheetsSynced: false,
          message: `Resposta de ${recordToDelete.userName} apagada do servidor, mas não foi localizada na Planilha Mestre para exclusão.`
        });
      }

    } catch (err: any) {
      console.error("[Delete-Evaluation] Erro ao excluir do Google Sheets:", err);
      return res.status(500).json({
        success: true, // Ainda retorna success true porque apagou da memória do servidor
        googleSheetsSynced: false,
        error: err.message,
        message: "Resposta apagada do servidor, mas ocorreu um erro ao excluir do Google Sheets: " + err.message
      });
    }
  });

  // Servir Vite em modo de desenvolvimento
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Servir arquivos de build estáticos em produção
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
    console.log(`- Para iniciar fluxo OAuth: http://localhost:${PORT}/api/auth/google`);
  });
}

startServer();
