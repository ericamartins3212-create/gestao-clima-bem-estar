import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { google } from "googleapis";
import dotenv from "dotenv";

// Carregar variáveis de ambiente
dotenv.config();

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
      
      // Preparar os dados para inserir na planilha seguindo o mesmo padrão do WorkspacePreview
      const values = [
        [
          record.date,
          record.time,
          record.userName,
          record.signature?.cpf || "Não Informado",
          record.userEmail,
          record.cargo,
          record.setor,
          record.lider,
          record.overallScore,
          record.answers?.obj_deseja_rh ? "Sim" : "Não",
          record.status,
          record.pdfUrl || "Laudo Gerado"
        ]
      ];

      // Tenta anexar na planilha
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: "A:L", // Colunas correspondentes a: Data, Hora, Nome, CPF, Email, Cargo, Setor, Líder, Pontuação Geral, Deseja RH, Status, Documento
        valueInputOption: "RAW",
        requestBody: {
          values
        }
      });

      console.log("Sincronização real com o Google Sheets concluída com sucesso!");
      return res.json({
        success: true,
        googleSheetsSynced: true,
        message: `Sincronizado com sucesso com a Planilha Mestre (ID: ${spreadsheetId})!`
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
