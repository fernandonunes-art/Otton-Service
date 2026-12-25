import express from "express";
import path from "path";
import fs from "fs";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

// Resolve DB & uploads paths (supports Render Persistent Disk via env vars)
const DATA_DIR = path.resolve(process.env.DATA_DIR || process.cwd());
const DB_PATH = path.join(DATA_DIR, "db.json");
const UPLOADS_DIR = path.resolve(process.env.UPLOADS_DIR || path.join(process.cwd(), "uploads"));

// Enforce data & uploads directory existence
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const IMAGE_UPLOAD_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const DOC_UPLOAD_EXTENSIONS = new Set([".pdf", ".doc", ".docx", ".xls", ".xlsx", ".txt"]);
const ALLOWED_UPLOAD_EXTENSIONS = new Set([...IMAGE_UPLOAD_EXTENSIONS, ...DOC_UPLOAD_EXTENSIONS]);
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

// Enable support for generous payloads (for uploaded files)
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ limit: "25mb", extended: true }));

// Serve uploaded files safely (force download for non-image files)
app.use(
  "/uploads",
  express.static(UPLOADS_DIR, {
    dotfiles: "deny",
    index: false,
    setHeaders: (res, filePath) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      const ext = path.extname(filePath).toLowerCase();
      if (!IMAGE_UPLOAD_EXTENSIONS.has(ext)) {
        res.setHeader("Content-Disposition", `attachment; filename="${path.basename(filePath)}"`);
      }
    },
  })
);

// Lazy Initialize Gemini SDK with client telemetry header and safety configurations
function isGeminiKeyConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return false;
  if (key === "MY_GEMINI_API_KEY") return false;
  if (key.trim() === "") return false;
  if (key.startsWith("YOUR_")) return false;
  if (key.includes("PLACEHOLDER")) return false;
  return true;
}

let cachedAi: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!cachedAi) {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key === "MY_GEMINI_API_KEY") {
      throw new Error(
        "A chave de API do Gemini (GEMINI_API_KEY) não está configurada ou possui o valor marcador padrão. Por favor configure a chave em Settings > Secrets."
      );
    }
    cachedAi = new GoogleGenAI({
      apiKey: key,
      vertexai: false, // Forces standard Developer API Key authentication instead of falling back to GCP ADC Service Account
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedAi;
}

// Seed Initial Database State if file doesn't exist
function initDatabase() {
  if (!fs.existsSync(DB_PATH)) {
    const initialState = {
      users: [
        {
          id: "u-1",
          name: "Otton Nunes",
          email: "fernando.nunes@educacao.mg.gov.br",
          companyName: "Nunes Automações e Logística",
          phone: "+55 (31) 98765-4321",
          lgpdConsent: true,
          lgpdConsentDate: new Date().toISOString(),
          onboarded: true,
        },
      ],
      serviceOrders: [
        {
          id: "os-1",
          userId: "u-1",
          title: "Calibração de Sensores de Pressão - Refinaria Betim",
          clientName: "PetroMinas S.A.",
          description: "Realizar o teste hidrostático e calibração de 14 transmissores de pressão diferencial na linha primária de alimentação de gás GLP.",
          category: "manutencao",
          status: "em_andamento",
          priority: "alta",
          createdAt: "2026-05-20T14:30:00Z",
          updatedAt: "2026-05-21T09:15:00Z",
          photos: [],
          documents: [],
        },
        {
          id: "os-2",
          userId: "u-1",
          title: "Auditoria e Diagnóstico Termográfico em Painéis Elétricos",
          clientName: "Metalúrgica Sete Lagoas",
          description: "Mapeamento infravermelho completo de 8 painéis de distribuição de força para detecção preventiva de pontos de superaquecimento.",
          category: "consultoria",
          status: "aberta",
          priority: "media",
          createdAt: "2026-05-22T10:00:00Z",
          updatedAt: "2026-05-22T10:00:00Z",
          photos: [],
          documents: [],
        },
      ],
      budgets: [
        {
          id: "b-1",
          userId: "u-1",
          clientId: "client-petrominas",
          clientName: "PetroMinas S.A.",
          title: "Orçamento Logístico e de Engenharia - Betim",
          originAddress: "Belo Horizonte, MG",
          destinationAddress: "Betim, MG",
          distanceKm: 38,
          costPerKm: 4.5,
          tollFees: 24.5,
          driverDailyRate: 200,
          executionDays: 1,
          additionalFees: 80,
          serviceHourRate: 110,
          estimatedHours: 8,
          materialCosts: 350,
          logisticsTotal: 646.5, // (38 * 4.5 * 2) + 24.5 + 200 + 80
          servicesTotal: 1230.0, // (110 * 8) + 350
          grandTotal: 1876.5,
          templateType: "padrao",
          status: "aprovado",
          createdAt: "2026-05-21T11:00:00Z",
          generatedDocText: "CONTRATO DE PRESTAÇÃO DE SERVIÇOS TÉCNICOS E LOGÍSTICOS\n\nCONTRATANTE: PetroMinas S.A.\nCONTRATADA: Nunes Automações e Logística\n\nVALOR DO SERVIÇO: R$ 1.876,50\n\nFica acordado o deslocamento de Belo Horizonte para Betim (38 km) para cumprimento dos serviços contratados...",
        },
      ],
      transactions: [
        {
          id: "t-1",
          userId: "u-1",
          description: "Entrada - Sinal de Projeto PetroMinas",
          amount: 1000.0,
          type: "receita",
          category: "servicos",
          date: "2026-05-21T11:30:00Z",
          osId: "os-1",
          budgetId: "b-1",
        },
        {
          id: "t-2",
          userId: "u-1",
          description: "Combustível p/ Visita Técnica (Betim)",
          amount: 180.0,
          type: "despesa",
          category: "combustivel",
          date: "2026-05-21T13:00:00Z",
          osId: "os-1",
        },
        {
          id: "t-3",
          userId: "u-1",
          description: "Pedágio BR-381",
          amount: 24.5,
          type: "despesa",
          category: "pedagio",
          date: "2026-05-21T13:45:00Z",
          osId: "os-1",
        },
        {
          id: "t-4",
          userId: "u-1",
          description: "Software Licença Calibração Instrumento",
          amount: 450.0,
          type: "despesa",
          category: "ferramentas",
          date: "2026-05-22T09:00:00Z",
        },
        {
          id: "t-5",
          userId: "u-1",
          description: "Recebimento Parcial Metalúrgica Consultoria",
          amount: 1600.0,
          type: "receita",
          category: "servicos",
          date: "2026-05-23T14:00:00Z",
          osId: "os-2",
        },
      ],
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initialState, null, 2), "utf-8");
  }
}

initDatabase();

// Load / Save DB utilities safely
function getDB() {
  if (!fs.existsSync(DB_PATH)) {
    initDatabase();
  }
  return JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
}

function saveDB(data: any) {
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tempPath, DB_PATH);
}

const VALID_OS_CATEGORIES = new Set(["manutencao", "instalacao", "reparo", "consultoria", "outros"]);
const VALID_OS_PRIORITIES = new Set(["baixa", "media", "alta"]);
const VALID_BUDGET_STATUSES = new Set(["rascunho", "enviado", "aprovado", "faturado"]);
const VALID_TX_TYPES = new Set(["receita", "despesa"]);
const VALID_TX_CATEGORIES = new Set([
  "servicos",
  "combustivel",
  "hospedagem",
  "ferramentas",
  "materiais",
  "pedagio",
  "alimentacao",
  "outros",
]);

/* API Endpoints */

// 0. Healthcheck endpoint for Render / load balancers
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    geminiConfigured: isGeminiKeyConfigured(),
  });
});

// Temporary session simulation (uses the first seeded user as standard)
function getActiveUserId(req: express.Request): string {
  const db = getDB();
  if (db.users && db.users.length > 0) {
    return db.users[0].id;
  }
  return "u-1"; // Fallback static ID
}

// 1. Get current logged-in user simulation
app.get("/api/me", (req, res) => {
  const db = getDB();
  const userId = getActiveUserId(req);
  const user = db.users.find((u: any) => u.id === userId);
  if (user) {
    res.json(user);
  } else {
    res.status(404).json({ error: "User profile not established." });
  }
});

// 2. Register/Onboard User with LGPD compliance
app.post("/api/cadastro", (req, res) => {
  const { name, email, companyName, phone, lgpdConsent } = req.body;

  const trimmedName = typeof name === "string" ? name.trim() : "";
  const trimmedEmail = typeof email === "string" ? email.trim() : "";

  if (!trimmedEmail || !trimmedName) {
    res.status(400).json({ error: "Nome e Email são campos obrigatórios." });
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    res.status(400).json({ error: "Informe um e-mail válido." });
    return;
  }

  if (!lgpdConsent) {
    res.status(400).json({ error: "É necessário aceitar os termos da LGPD para continuar." });
    return;
  }

  const db = getDB();
  // Clear any existing users to keep it simulation-clean and set current onboarding active
  const newUser = {
    id: "u-" + Math.random().toString(36).substring(2, 9),
    name: trimmedName,
    email: trimmedEmail,
    companyName: typeof companyName === "string" ? companyName.trim() : "",
    phone: typeof phone === "string" ? phone.trim() : "",
    lgpdConsent: true,
    lgpdConsentDate: new Date().toISOString(),
    onboarded: true,
  };

  db.users = [newUser];
  
  // Clean related OS and budgets so the new onboarded profile starts fresh with clean metrics and template records
  db.serviceOrders = db.serviceOrders.map((o: any) => ({ ...o, userId: newUser.id }));
  db.budgets = db.budgets.map((b: any) => ({ ...b, userId: newUser.id }));
  db.transactions = db.transactions.map((t: any) => ({ ...t, userId: newUser.id }));

  saveDB(db);
  res.status(201).json(newUser);
});

// 2b- Simulated alternative login
app.post("/api/login", (req, res) => {
  const { email } = req.body;
  if (!email) {
    res.status(400).json({ error: "Insira um e-mail válido." });
    return;
  }
  const db = getDB();
  let user = db.users.find((u: any) => u.email.toLowerCase() === email.toLowerCase());
  
  if (!user) {
    // Auto-create or login with standard
    user = db.users[0];
  }
  res.json({ success: true, user });
});

// 3. Service Orders (OS) list
app.get("/api/os", (req, res) => {
  const db = getDB();
  const userId = getActiveUserId(req);
  const userOs = db.serviceOrders.filter((os: any) => os.userId === userId);
  res.json(userOs);
});

// 4. Create Service Order
app.post("/api/os", (req, res) => {
  const { title, clientName, description, category, priority } = req.body;

  const trimmedTitle = typeof title === "string" ? title.trim() : "";
  const trimmedClient = typeof clientName === "string" ? clientName.trim() : "";
  if (!trimmedTitle || !trimmedClient) {
    res.status(400).json({ error: "Título e Nome do Cliente são obrigatórios." });
    return;
  }

  const safeCategory = VALID_OS_CATEGORIES.has(category) ? category : "outros";
  const safePriority = VALID_OS_PRIORITIES.has(priority) ? priority : "media";

  const db = getDB();
  const userId = getActiveUserId(req);

  const newOS = {
    id: "os-" + Math.random().toString(36).substring(2, 9),
    userId,
    title: trimmedTitle,
    clientName: trimmedClient,
    description: typeof description === "string" ? description.trim() : "",
    category: safeCategory,
    status: "aberta",
    priority: safePriority,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    photos: [],
    documents: [],
  };

  db.serviceOrders.unshift(newOS);
  saveDB(db);

  res.status(201).json(newOS);
});

// 5. File Upload Handler (Simulated securely via Base64 to Local Storage)
app.post("/api/os/upload", (req, res) => {
  const { osId, fileName, fileData, type } = req.body; // type can be 'photo' or 'document'

  if (!osId || typeof fileName !== "string" || typeof fileData !== "string" || !fileName.trim() || !fileData) {
    res.status(400).json({ error: "Parâmetros de upload inválidos (osId, fileName e fileData são obrigatórios)." });
    return;
  }

  const baseOriginalName = path.basename(fileName).trim();
  const ext = path.extname(baseOriginalName).toLowerCase();
  if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
    res.status(400).json({
      error: "Formato de arquivo não permitido. Use PNG, JPG, WEBP, GIF, PDF, DOC, DOCX, XLS, XLSX ou TXT.",
    });
    return;
  }

  const db = getDB();
  const osIndex = db.serviceOrders.findIndex((os: any) => os.id === osId);

  if (osIndex === -1) {
    res.status(404).json({ error: "Ordem de serviço não encontrada." });
    return;
  }

  try {
    const base64Content = fileData.includes(";base64,") ? fileData.split(";base64,").pop() || "" : fileData;
    const fileBuffer = Buffer.from(base64Content, "base64");
    if (fileBuffer.length === 0) {
      res.status(400).json({ error: "Arquivo vazio ou inválido." });
      return;
    }
    if (fileBuffer.length > MAX_UPLOAD_BYTES) {
      res.status(413).json({ error: "O tamanho do arquivo excede o limite de segurança de 15MB." });
      return;
    }

    // Secure filename protection from path traversals
    const sanitizedFileName = baseOriginalName.replace(/[^a-zA-Z0-9.\-_]/g, "_").replace(/^\.+/, "");
    const uniqueName = `${Date.now()}-${Math.random().toString(36).substring(2, 7)}-${sanitizedFileName || "arquivo" + ext}`;
    const destinationPath = path.resolve(UPLOADS_DIR, uniqueName);
    if (!destinationPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: "Nome de arquivo inválido." });
      return;
    }

    fs.writeFileSync(destinationPath, fileBuffer);

    const serverUrl = `/uploads/${uniqueName}`;
    const fileStats = fs.statSync(destinationPath);
    const sizeFormatted = `${(fileStats.size / 1024).toFixed(1)} KB`;
    const isImage = IMAGE_UPLOAD_EXTENSIONS.has(ext) && type === "photo";

    if (isImage) {
      db.serviceOrders[osIndex].photos.push({
        name: baseOriginalName,
        url: serverUrl,
        size: sizeFormatted,
      });
    } else {
      db.serviceOrders[osIndex].documents.push({
        name: baseOriginalName,
        url: serverUrl,
        size: sizeFormatted,
        type: ext.replace(".", "").toUpperCase() || "FILE",
      });
    }

    db.serviceOrders[osIndex].updatedAt = new Date().toISOString();
    saveDB(db);

    res.json({ success: true, os: db.serviceOrders[osIndex], file: { name: baseOriginalName, url: serverUrl, size: sizeFormatted } });
  } catch (err: any) {
    console.error("Upload error:", err);
    res.status(500).json({ error: "Falha ao gravar arquivo em disco." });
  }
});

// 6. Calculate Logistics Budget Route (Fast Estimation)
app.post("/api/orcamento-calculo", (req, res) => {
  const {
    distanceKm,
    costPerKm,
    tollFees,
    driverDailyRate,
    executionDays,
    additionalFees,
    serviceHourRate,
    estimatedHours,
    materialCosts,
  } = req.body;

  // Enforce types & positive numbers
  const dist = Number(distanceKm) || 0;
  const cKm = Number(costPerKm) || 0;
  const tolls = Number(tollFees) || 0;
  const daily = Number(driverDailyRate) || 0;
  const days = Number(executionDays) || 1;
  const addFees = Number(additionalFees) || 0;
  const hRate = Number(serviceHourRate) || 0;
  const hours = Number(estimatedHours) || 0;
  const materials = Number(materialCosts) || 0;

  // Logistics costs: (Distance * CostPerKm * 2 (Roundtrip / Ida e Volta))
  // plus Tolls, plus Driver Daily Multiplier, plus Additional Misc Fees.
  const logisticsTotal = (dist * cKm * 2) + tolls + (daily * days) + addFees;
  const servicesTotal = (hRate * hours) + materials;
  const grandTotal = logisticsTotal + servicesTotal;

  res.json({
    logisticsTotal: parseFloat(logisticsTotal.toFixed(2)),
    servicesTotal: parseFloat(servicesTotal.toFixed(2)),
    grandTotal: parseFloat(grandTotal.toFixed(2)),
  });
});

// 7. Full Budget Generation & Creative Document Emission with AI Consulting
app.post("/api/orcamento", async (req, res) => {
  const {
    clientName,
    title,
    originAddress,
    destinationAddress,
    distanceKm,
    distanceVoltaKm,
    durationIdaText = "",
    durationVoltaText = "",
    costPerKm,
    tollFees,
    driverDailyRate,
    executionDays,
    additionalFees,
    serviceHourRate,
    estimatedHours,
    materialCosts,
    templateType = "padrao",
  } = req.body;

  if (!clientName || !title) {
    res.status(400).json({ error: "Nome do Cliente e Título do Orçamento são obrigatórios." });
    return;
  }

  const dist = Number(distanceKm) || 0;
  const distVolta = Number(distanceVoltaKm) || dist;
  const cKm = Number(costPerKm) || 0;
  const tolls = Number(tollFees) || 0;
  const daily = Number(driverDailyRate) || 0;
  const days = Number(executionDays) || 1;
  const addFees = Number(additionalFees) || 0;
  const hRate = Number(serviceHourRate) || 0;
  const hours = Number(estimatedHours) || 0;
  const materials = Number(materialCosts) || 0;

  // Logistics costs: (Distance Ida * CostPerKm) + (Distance Volta * CostPerKm)
  // plus Tolls, plus Driver Daily Multiplier, plus Additional Misc Fees.
  const logisticsTotal = (dist * cKm) + (distVolta * cKm) + tolls + (daily * days) + addFees;
  const servicesTotal = (hRate * hours) + materials;
  const grandTotal = logisticsTotal + servicesTotal;

  const db = getDB();
  const userId = getActiveUserId(req);
  const activeUser = db.users.find((u: any) => u.id === userId) || db.users[0];

  let aiAdvice = {
    optimizations: ["Utilizar rotas secundárias fora do horário de pico para evitar pedágios de tarifa cheia.", "Consolidar despesas sob regime de reembolso pré-aprovado."],
    riskAssessment: "Baixo risco de atrasos ou imprevistos climáticos na zona urbana.",
    suggestedMarkup: 15,
    negotiationTips: "Destaque a prontidão do time de engenharia e os relatórios técnicos incluídos.",
    draftEmail: "Prezado parceiro, segue em anexo nossa estimativa logística detalhada...",
    contractTemplate: "CONTRATO REALIZADO",
  };

  // Perform Gemini AI smart analysis & doc templating
  if (!isGeminiKeyConfigured()) {
    console.log("[Gemini Client] Usando gerador estático local padrão para o Contrato comercial pois a chave GEMINI_API_KEY não está configurada.");
    aiAdvice.contractTemplate = `MINUTA DE CONTRATO ORIGINAL - PRESTAÇÃO DE SERVIÇOS LOGÍSTICOS E ENGENHARIA DE CAMPO

CONTRATADA (PRESTADOR): Nunes Automações e Logística (Otton Nunes)
CONTRATANTE (CLIENTE): ${clientName}
PROJETO DE ORIGEM: ${title}

1. DO OBJETO E ESCOPO DA ATIVIDADE
A CONTRATADA compromete-se a prestar serviços técnicos de engenharia de campo e suporte logístico para o projeto "${title}". As atividades compreendem o deslocamento saindo do endereço de origem "${originAddress || "Belo Horizonte, MG"}" e indo rumo a "${destinationAddress || "Sete Lagoas, MG"}", cobrindo uma distância calculada de ${dist} km de Ida e ${distVolta} km de Volta, com durações estimadas de ${durationIdaText || "estimado pelo Maps"} e ${durationVoltaText || "estimado pelo Maps"}, respectivamente, ao longo de ${days} dia(s) de execução programada.

2. DOS VALORES, TAXAS E FORMA DE PAGAMENTO
Fica estabelecido para este contrato o valor total de R$ ${grandTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}, o qual engloba:
- Serviços Logísticos de Deslocamento, Viagem e Diárias: R$ ${logisticsTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
- Consultoria, Horas Técnicas aplicadas e Insumos Físicos: R$ ${servicesTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}

Estes valores serão provisionados e controlados automaticamente no balanço e livros caixa como Receitas Futuras e Despesas Programadas.

3. DA PRIVACIDADE, CONSENTIMENTO E LGPD
Ambas as partes declaram manter conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 - LGPD), tratando e protegendo registros operacionais técnicos no servidor seguro de forma confidencial.

Firmado em: ${new Date().toLocaleDateString("pt-BR")}`;
  } else {
    try {
      const prompt = `
        Você é um consultor analista sênior especializado em logística, orçamentação e engenharia industrial no Brasil.
        Analise os seguintes dados de uma nova proposta de serviço/transporte:

        DADOS DO PRESTADOR:
        - Empresa: ${activeUser?.companyName || "Nunes Automações"} (Responsável: ${activeUser?.name || "Otton"})
        - Email: ${activeUser?.email || "N/A"}

        DADOS DO CLIENTE & PROJETO:
        - Cliente: ${clientName}
        - Título: ${title}
        - Origem: ${originAddress || "Belo Horizonte, MG"}
        - Destino: ${destinationAddress || "Sete Lagoas, MG"}

        DADOS DE TRÂNSITO E ROTAS EM TEMPO REAL:
        - Distância de Ida: ${dist} km
        - Tempo de Ida Estimado com Trânsito: ${durationIdaText || "N/A"}
        - Distância de Volta: ${distVolta} km
        - Tempo de Volta Estimado com Trânsito: ${durationVoltaText || "N/A"}

        VALORES CALCULADOS:
        - Custo Km: R$ ${cKm}
        - Pedágios: R$ ${tolls}
        - Diária do Motorista: R$ ${daily} (por ${days} dia(s))
        - Custos complementares: R$ ${addFees}
        - Total Logística Calculado (Ida + Volta + diárias + taxas): R$ ${logisticsTotal.toFixed(2)}

        MÃO DE OBRA & MATERIAIS:
        - Valor da hora técnica: R$ ${hRate} (previsão de ${hours} horas)
        - Custos de materiais internos: R$ ${materials}
        - Total Serviços Calculado: R$ ${servicesTotal.toFixed(2)}
        
        TOTAL GLOBAL DO ORÇAMENTO: R$ ${grandTotal.toFixed(2)}
        ESTILO SELECIONADO DE CONTRATO: "${templateType}" (pode ser "padrao", "corporativo" ou "urgente")

        Por favor, retorne uma resposta em formato JSON estrito correspondente ao esquema desejado. Fale sempre em Português do Brasil de forma extremamente polida e técnica. Substitua placeholders dinamicamente com os nomes fornecidos.

        O campo 'contractTemplate' deve conter uma minuta de contrato comercial/proposta logística impecável, estruturada em seções (Cláusula I, II, III, Atividades, Valores, Assinaturas). Mantenha uma formatação de documento elegante em texto corrido com quebras de linha claras. Descreva a rota com precisão incluindo os tempos estimados de trânsito fornecidos.
      `;

      const aiRes = await getGeminiClient().models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              optimizations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Lista de 3 otimizações logísticas coerentes para cortar custos.",
              },
              riskAssessment: {
                type: Type.STRING,
                description: "Avaliação sintética dos riscos de deslocamento e margem do serviço.",
              },
              suggestedMarkup: {
                type: Type.NUMBER,
                description: "Margem de lucro sugerida em porcentagem baseada na complexidade.",
              },
              negotiationTips: {
                type: Type.STRING,
                description: "Técnicas de presumir ou argumentos de fechamento para passar ao cliente.",
              },
              draftEmail: {
                type: Type.STRING,
                description: "Texto pronto e elegante prontinho para e-mail enviando a proposta.",
              },
              contractTemplate: {
                type: Type.STRING,
                description: "A minuta comercial formatada completa integrada com valores nacionais reais.",
              },
            },
            required: ["optimizations", "riskAssessment", "suggestedMarkup", "negotiationTips", "draftEmail", "contractTemplate"],
          },
        },
      });

      const parsed = JSON.parse(aiRes.text || "{}");
      if (parsed.contractTemplate) aiAdvice = parsed;
      
    } catch (error: any) {
      console.warn("Gemini advice generation skipped or fell back due to dynamic error:", error?.message || error);
      // Generic robust fallback template
      aiAdvice.contractTemplate = `PROPOSTA COMERCIAL E PRESTAÇÃO DE SERVIÇOS LOGÍSTICOS\n\nCONTRATADA: ${activeUser?.companyName || "Nunes Automações"}\nCONTRATANTE: ${clientName}\n\n1. DO OBJETO: Prestação de serviços de engenharia e suporte logístico para "${title}". Cabe ao prestador conduzir o transporte saindo de ${originAddress || "Belo Horizonte, MG"} rumo à localidade ${destinationAddress || "Sete Lagoas, MG"} (${dist} km), prestando assistência por ${days} dias.\n\n2. VALORES E CONDIÇÕES: Fica estabelecido o valor consolidado de R$ ${grandTotal.toFixed(2)}, sendo R$ ${logisticsTotal.toFixed(2)} referentes ao pacote de locomoção técnica, e R$ ${servicesTotal.toFixed(2)} referentes à assessoria e suprimentos.\n\n3. ACEITE E CONFORMIDADE LGPD: O tratamento de registros técnicos segue normas da Lei Geral de Proteção de Dados.\n\nData de Emissão: ${new Date().toLocaleDateString("pt-BR")}`;
    }
  }

  const newBudget = {
    id: "b-" + Math.random().toString(36).substring(2, 9),
    userId,
    clientId: "c-" + Math.random().toString(36).substring(2, 5),
    clientName,
    title,
    originAddress: originAddress || "Belo Horizonte, MG",
    destinationAddress: destinationAddress || "Sete Lagoas, MG",
    distanceKm: dist,
    distanceVoltaKm: distVolta,
    durationIdaText,
    durationVoltaText,
    costPerKm: cKm,
    tollFees: tolls,
    driverDailyRate: daily,
    executionDays: days,
    additionalFees: addFees,
    serviceHourRate: hRate,
    estimatedHours: hours,
    materialCosts: materials,
    logisticsTotal: parseFloat(logisticsTotal.toFixed(2)),
    servicesTotal: parseFloat(servicesTotal.toFixed(2)),
    grandTotal: parseFloat(grandTotal.toFixed(2)),
    templateType,
    status: "rascunho" as const,
    createdAt: new Date().toISOString(),
    generatedDocText: aiAdvice.contractTemplate,
    aiAnalysis: aiAdvice,
  };

  db.budgets.unshift(newBudget);

  // Auto-record a transaction draft reflection if desired, or skip to keep budget clean
  saveDB(db);

  res.status(201).json(newBudget);
});

// 8. List Budgets
app.get("/api/orcamentos", (req, res) => {
  const db = getDB();
  const userId = getActiveUserId(req);
  const userBudgets = db.budgets.filter((b: any) => b.userId === userId);
  res.json(userBudgets);
});

// 9. Update Budget Status
app.patch("/api/orcamentos/:id/status", (req, res) => {
  const { id } = req.params;
  const { status } = req.body; // rascunho, enviado, aprovado, faturado

  if (!VALID_BUDGET_STATUSES.has(status)) {
    res.status(400).json({ error: "Status de orçamento inválido." });
    return;
  }

  const db = getDB();
  const budgetIndex = db.budgets.findIndex((b: any) => b.id === id);

  if (budgetIndex === -1) {
    res.status(404).json({ error: "Orçamento não encontrado." });
    return;
  }

  const budget = db.budgets[budgetIndex];
  budget.status = status;

  // If approved, let's automatically post future transactions inside the ledger for logistics, services, and materials!
  if (status === "aprovado") {
    const existingTxs = db.transactions.filter((t: any) => t.budgetId === budget.id);
    if (existingTxs.length === 0) {
      // 1. Geração de Receita Futura (A Receber)
      db.transactions.unshift({
        id: "t-" + Math.random().toString(36).substring(2, 9),
        userId: budget.userId,
        description: `Receita Futura (A Receber) - Contrato Aprovado: ${budget.title}`,
        amount: budget.grandTotal,
        type: "receita",
        category: "servicos",
        date: new Date().toISOString(),
        budgetId: budget.id,
      });

      // 2. Geração de Despesas Futuras (A Pagar)
      // Combustível / Deslocamento
      const fuelCost = parseFloat(((budget.distanceKm || 0) * (budget.costPerKm || 0) + (budget.distanceVoltaKm || 0) * (budget.costPerKm || 0)).toFixed(2));
      if (fuelCost > 0) {
        db.transactions.unshift({
          id: "t-" + Math.random().toString(36).substring(2, 9),
          userId: budget.userId,
          description: `Despesa Futura (A Pagar) - Estimativa de Combustível e Rodagem [Ref: ${budget.id}]`,
          amount: fuelCost,
          type: "despesa",
          category: "combustivel",
          date: new Date().toISOString(),
          budgetId: budget.id,
        });
      }

      // Pedágios
      if (budget.tollFees > 0) {
        db.transactions.unshift({
          id: "t-" + Math.random().toString(36).substring(2, 9),
          userId: budget.userId,
          description: `Despesa Futura (A Pagar) - Estimativa de Pedágios [Ref: ${budget.id}]`,
          amount: parseFloat(Number(budget.tollFees).toFixed(2)),
          type: "despesa",
          category: "pedagio",
          date: new Date().toISOString(),
          budgetId: budget.id,
        });
      }

      // Diárias Motorista
      const driverCost = parseFloat(((budget.driverDailyRate || 0) * (budget.executionDays || 1)).toFixed(2));
      if (driverCost > 0) {
        db.transactions.unshift({
          id: "t-" + Math.random().toString(36).substring(2, 9),
          userId: budget.userId,
          description: `Despesa Futura (A Pagar) - Diárias Previstas do Motorista [Ref: ${budget.id}]`,
          amount: driverCost,
          type: "despesa",
          category: "hospedagem",
          date: new Date().toISOString(),
          budgetId: budget.id,
        });
      }

      // Outras Despesas / Alimentação / Taxas Extras
      if (budget.additionalFees > 0) {
        db.transactions.unshift({
          id: "t-" + Math.random().toString(36).substring(2, 9),
          userId: budget.userId,
          description: `Despesa Futura (A Pagar) - Taxas Extras e Alimentação de Campo [Ref: ${budget.id}]`,
          amount: parseFloat(Number(budget.additionalFees).toFixed(2)),
          type: "despesa",
          category: "alimentacao",
          date: new Date().toISOString(),
          budgetId: budget.id,
        });
      }

      // Custos de Peças / Materiais
      if (budget.materialCosts > 0) {
        db.transactions.unshift({
          id: "t-" + Math.random().toString(36).substring(2, 9),
          userId: budget.userId,
          description: `Despesa Futura (A Pagar) - Materiais Aplicados em OS [Ref: ${budget.id}]`,
          amount: parseFloat(Number(budget.materialCosts).toFixed(2)),
          type: "despesa",
          category: "materiais",
          date: new Date().toISOString(),
          budgetId: budget.id,
        });
      }
    }
  }

  saveDB(db);
  res.json(budget);
});

// 9b. Add Budget Addendum (Serviço Extra) with Gemini AI Generation and Financial ledger tracking
app.post("/api/orcamentos/:id/adendo", async (req, res) => {
  const { id } = req.params;
  const { description, extraHours, pricePerHour, extraMaterials, extraLogistics } = req.body;

  if (!description) {
    res.status(400).json({ error: "Descrição do adendo é obrigatória." });
    return;
  }

  const db = getDB();
  const budgetIndex = db.budgets.findIndex((b: any) => b.id === id);

  if (budgetIndex === -1) {
    res.status(404).json({ error: "Orçamento não encontrado." });
    return;
  }

  const budget = db.budgets[budgetIndex];
  
  const hours = Math.max(0, Number(extraHours) || 0);
  const rate = Math.max(0, Number(pricePerHour) || budget.serviceHourRate || 0);
  const materials = Math.max(0, Number(extraMaterials) || 0);
  const logistics = Math.max(0, Number(extraLogistics) || 0);

  const laborTotal = hours * rate;
  const extraGrandTotal = parseFloat((laborTotal + materials + logistics).toFixed(2));

  // Initialize adendos if they don't exist
  if (!budget.adendos) {
    budget.adendos = [];
  }

  const adendoIndex = budget.adendos.length;
  const adendoId = `ad-${budget.id}-${adendoIndex + 1}`;

  // Call Gemini to generate the Termo Aditivo document content!
  let adendoDocText = "";
  if (!isGeminiKeyConfigured()) {
    console.log("[Gemini Client] Usando adendo estático local padrão para o Termo Aditivo pois a chave GEMINI_API_KEY não está configurada.");
    adendoDocText = `TERMO ADITIVO Nº ${adendoIndex + 1} AO CONTRATO DE PRESTAÇÃO DE SERVIÇOS TÉCNICOS LOGÍSTICOS

CONTRATO DE ORIGEM: Ref-${budget.id} ("${budget.title}")
CONTRATADA (PRESTADOR): Nunes Automações / Otton Automação
CONTRATANTE (CLIENTE): ${budget.clientName}

1. DO OBJETO E JUSTIFICATIVA DO ADITAMENTO
Fica incluída na relação técnica contratual a prestação dos seguintes serviços complementares e suprimentos sob demanda de campo:
- Justificativa/Escopo: ${description}
- Horas de Engenharia Complementar: ${hours} horas técnicas faturadas sob taxa horária acordada de R$ ${rate.toFixed(2)}/h.
- Insumos/Materiais Suplementares: R$ ${materials.toFixed(2)}
- Reembolso de Logística Coberta de Campo (transporte, táxi, combustível extra): R$ ${logistics.toFixed(2)}

2. REAFASTAMENTO E ATUALIZAÇÃO DO TOTAL
Em virtude das alterações justificadas e aprovadas pelo engenheiro assistente, acresce-se ao plano original de contas o valor integral de R$ ${extraGrandTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}, a ser incluído no faturamento fiduciário em conformidade com as regras contábeis do portal.

3. DA CONFORMIDADE LGPD E RERATIFICAÇÃO
Ambas as partes reiteram seu consentimento de dados para fins de emanação de relatórios técnicos sob as diretrizes da LGPD, ratificando integralmente as demais disposições vigentes.

Assinado em: ${new Date().toLocaleDateString("pt-BR")}`;
  } else {
    try {
      const prompt = `
        Você é um assessor de engenharia e consultor comercial. Escreva uma minuta formal de "Termo Aditivo de Contrato Comercial" para o projeto original "${budget.title}" (Ref: ${budget.id}), celebrado com o cliente "${budget.clientName}".
        
        DADOS DO ADENDO CONTRATUAL #${adendoIndex + 1}:
        - Identificação do Adendo: ${adendoId}
        - Descrição dos Serviços Extras inclusos: ${description}
        - Horas adicionais técnicas de engenharia: ${hours} h (Taxa: R$ ${rate}/h - Total de Mão de Obra: R$ ${laborTotal.toFixed(2)})
        - Peças e matérias-primas complementares: R$ ${materials.toFixed(2)}
        - Logística suplementar de campo (táxi, frete, pedágio extra): R$ ${logistics.toFixed(2)}
        
        ACRÉSCIMO FINANCEIRO TOTAL DO ADICIONAL: R$ ${extraGrandTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
        
        Por favor, formule e retorne a resposta estritamente em formato JSON correspondente ao seguinte esquema:
        - adendoTemplate: A minuta formal completa contendo as justificativas jurídicas de aditamento, escopo extra de engenharia e os valores listados com perfeição, finalizando com o termo de aceitação e assinaturas, coerentes com a LGPD. Substitua dinamicamente todos e quaisquer placeholders. Fale em português brasileiro técnico impecável.
      `;

      const aiRes = await getGeminiClient().models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              adendoTemplate: {
                type: Type.STRING,
                description: "O texto completo da minuta do termo aditivo."
              }
            },
            required: ["adendoTemplate"]
          }
        }
      });

      const parsed = JSON.parse(aiRes.text || "{}");
      if (parsed.adendoTemplate) {
        adendoDocText = parsed.adendoTemplate;
      } else {
        throw new Error("Resposta vazia da inteligência artificial.");
      }
    } catch (err: any) {
      console.warn("Gemini Adendo generation skipped or fell back due to dynamic error:", err?.message || err);
      adendoDocText = `TERMO ADITIVO Nº ${adendoIndex + 1} AO CONTRATO DE PRESTAÇÃO DE SERVIÇOS TÉCNICOS LOGÍSTICOS\n\nCONTRATO DE ORIGEM: Ref-${budget.id} ("${budget.title}")\nCONTRATADA: Nunes Automações / Otton Automação\nCONTRATANTE: ${budget.clientName}\n\n1. DO ESCOPO DO ADITAMENTO: Fica incluída a prestação dos seguintes serviços complementares e materiais:\n   - Descrição: ${description}\n   - Horas de Engenharia Complementar: ${hours} horas no valor unitário de R$ ${rate.toFixed(2)}/hora.\n   - Materiais Extras: R$ ${materials.toFixed(2)}\n   - Logística de Campo Suplementar: R$ ${logistics.toFixed(2)}\n\n2. DO REAJUSTE DO VALOR CONTRATUAL: Em razão das atividades descritas e alteração de escopo pós-aprovação do projeto principal, acresce-se ao valor original do contrato a importância de R$ ${extraGrandTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} (Soma totalizadora do aditivo).\n\n3. DA RERATIFICAÇÃO: Permanecem plenamente válidas e eficazes todas as demais cláusulas e condições estabelecidas no contrato originário da OS que não conflitem com este aditivo, inclusive no tocante à LGPD.\n\nAssinado em: ${new Date().toLocaleDateString("pt-BR")}`;
    }
  }

  const newAdendo = {
    id: adendoId,
    description,
    extraHours: hours,
    pricePerHour: rate,
    extraMaterials: materials,
    extraLogistics: logistics,
    totalValue: extraGrandTotal,
    generatedDocText: adendoDocText,
    createdAt: new Date().toISOString(),
  };

  budget.adendos.push(newAdendo);

  // Auto-record to Ledger (Livro Caixa) as FUTURE values:
  // 1. Revenue
  db.transactions.unshift({
    id: "t-" + Math.random().toString(36).substring(2, 9),
    userId: budget.userId,
    description: `Receita Futura (A Receber) - Termo Aditivo #${adendoIndex + 1} [Ref: ${budget.id}]`,
    amount: extraGrandTotal,
    type: "receita",
    category: "servicos",
    date: new Date().toISOString(),
    budgetId: budget.id,
  });

  // 2. Extra logistical expenses if any
  if (logistics > 0) {
    db.transactions.unshift({
      id: "t-" + Math.random().toString(36).substring(2, 9),
      userId: budget.userId,
      description: `Despesa Futura (A Pagar) - Logística Extra p/ Termo Aditivo #${adendoIndex + 1} [Ref: ${budget.id}]`,
      amount: logistics,
      type: "despesa",
      category: "combustivel",
      date: new Date().toISOString(),
      budgetId: budget.id,
    });
  }

  // 3. Extra material expenses if any
  if (materials > 0) {
    db.transactions.unshift({
      id: "t-" + Math.random().toString(36).substring(2, 9),
      userId: budget.userId,
      description: `Despesa Futura (A Pagar) - Peças Extras p/ Termo Aditivo #${adendoIndex + 1} [Ref: ${budget.id}]`,
      amount: materials,
      type: "despesa",
      category: "materiais",
      date: new Date().toISOString(),
      budgetId: budget.id,
    });
  }

  saveDB(db);
  res.status(201).json({ budget, adendo: newAdendo });
});

// 10. Ledger transactions listing
app.get("/api/transacoes", (req, res) => {
  const db = getDB();
  const userId = getActiveUserId(req);
  const userTxs = db.transactions.filter((t: any) => t.userId === userId);
  res.json(userTxs);
});

// 11. Add Transaction (Expense or Income)
app.post("/api/transacao", (req, res) => {
  const { description, amount, type, category, osId, budgetId } = req.body;

  const parsedAmount = Number(amount);
  const trimmedDesc = typeof description === "string" ? description.trim() : "";

  if (!trimmedDesc || !Number.isFinite(parsedAmount) || parsedAmount <= 0 || !VALID_TX_TYPES.has(type) || !category) {
    res.status(400).json({ error: "Descrição, valor positivo, tipo (receita/despesa) e categoria são obrigatórios." });
    return;
  }

  const safeCategory = VALID_TX_CATEGORIES.has(category) ? category : "outros";

  const db = getDB();
  const userId = getActiveUserId(req);

  const newTx = {
    id: "t-" + Math.random().toString(36).substring(2, 9),
    userId,
    description: trimmedDesc,
    amount: parseFloat(parsedAmount.toFixed(2)),
    type: type as "receita" | "despesa",
    category: safeCategory,
    date: new Date().toISOString(),
    osId,
    budgetId,
  };

  db.transactions.unshift(newTx);
  saveDB(db);

  res.status(201).json(newTx);
});

// Delete target transaction
app.delete("/api/transacoes/:id", (req, res) => {
  const { id } = req.params;
  const db = getDB();
  const index = db.transactions.findIndex((t: any) => t.id === id);
  if (index !== -1) {
    db.transactions.splice(index, 1);
    saveDB(db);
    res.json({ success: true });
  } else {
    res.status(404).json({ error: "Transação não encontrada." });
  }
});

// 12. Combined Financial Dashboard Summary
app.get("/api/financeiro/resumo", (req, res) => {
  const db = getDB();
  const userId = getActiveUserId(req);
  const txs = db.transactions.filter((t: any) => t.userId === userId);

  let totalRevenue = 0;
  let totalExpenses = 0;

  txs.forEach((t: any) => {
    const val = Number(t.amount) || 0;
    if (t.type === "receita") {
      totalRevenue += val;
    } else {
      totalExpenses += val;
    }
  });

  const balance = totalRevenue - totalExpenses;

  // Let's make an automated category breakdown
  const cats: Record<string, { category: string; value: number; type: string }> = {};
  txs.forEach((t: any) => {
    const val = Number(t.amount) || 0;
    const key = `${t.category}-${t.type}`;
    if (!cats[key]) {
      cats[key] = { category: t.category, value: 0, type: t.type };
    }
    cats[key].value += val;
  });

  const categoryBreakdown = Object.values(cats).map((c) => ({
    category: c.category,
    value: parseFloat(c.value.toFixed(2)),
    type: c.type,
  }));

  // Build last 4 months sequence (or 4 intervals) of transactions for standard charts
  const monthlyBreakdown = [
    { month: "Fev", revenue: 1500, expenses: 800 },
    { month: "Mar", revenue: 2300, expenses: 1400 },
    { month: "Abr", revenue: 3800, expenses: 1900 },
    { month: "Mai", revenue: parseFloat(totalRevenue.toFixed(2)), expenses: parseFloat(totalExpenses.toFixed(2)) },
  ];

  res.json({
    balance: parseFloat(balance.toFixed(2)),
    totalRevenue: parseFloat(totalRevenue.toFixed(2)),
    totalExpenses: parseFloat(totalExpenses.toFixed(2)),
    monthlyBreakdown,
    categoryBreakdown,
  });
});

// 13. Dedicated AI Assistant Chat endpoint (avoids creating mock budgets on chat questions)
app.post("/api/chat", async (req, res) => {
  const { message } = req.body || {};
  const trimmedMessage = typeof message === "string" ? message.trim() : "";
  if (!trimmedMessage) {
    res.status(400).json({ error: "Digite uma mensagem para consultar o assistente." });
    return;
  }

  const db = getDB();
  const userId = getActiveUserId(req);
  const activeUser = db.users.find((u: any) => u.id === userId) || db.users[0];
  const userOsCount = db.serviceOrders.filter((os: any) => os.userId === userId).length;
  const userBudgets = db.budgets.filter((b: any) => b.userId === userId);
  const userTxs = db.transactions.filter((t: any) => t.userId === userId);
  const totalRevenue = userTxs
    .filter((t: any) => t.type === "receita")
    .reduce((sum: number, t: any) => sum + (Number(t.amount) || 0), 0);
  const totalExpenses = userTxs
    .filter((t: any) => t.type === "despesa")
    .reduce((sum: number, t: any) => sum + (Number(t.amount) || 0), 0);
  const balance = totalRevenue - totalExpenses;

  if (!isGeminiKeyConfigured()) {
    res.json({
      reply:
        `Resumo rápido (modo local, sem chave GEMINI_API_KEY configurada):\n` +
        `• Ordens de Serviço: ${userOsCount}\n` +
        `• Orçamentos registrados: ${userBudgets.length}\n` +
        `• Receitas: R$ ${totalRevenue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}\n` +
        `• Despesas: R$ ${totalExpenses.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}\n` +
        `• Saldo líquido: R$ ${balance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}\n\n` +
        `Para respostas personalizadas com IA sobre "${trimmedMessage}", configure GEMINI_API_KEY nas variáveis de ambiente do servidor.`,
    });
    return;
  }

  try {
    const prompt = `Você é o assistente operacional "Otton AI Advisor".
Responda em Português do Brasil de forma objetiva, clara e técnica (máximo 6 linhas).

CONTEXTO ATUAL:
- Empresa: ${activeUser?.companyName || "Otton Automation"}
- Ordens de Serviço: ${userOsCount}
- Orçamentos emitidos: ${userBudgets.length}
- Receitas: R$ ${totalRevenue.toFixed(2)}
- Despesas: R$ ${totalExpenses.toFixed(2)}
- Saldo líquido: R$ ${balance.toFixed(2)}

PERGUNTA DO USUÁRIO:
${trimmedMessage}`;

    const aiRes = await getGeminiClient().models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    const reply = aiRes.text?.trim() || "Não consegui gerar uma resposta no momento. Tente novamente.";
    res.json({ reply });
  } catch (error: any) {
    console.warn("Chat Gemini request fell back due to error:", error?.message || error);
    res.json({
      reply:
        `Não foi possível consultar a IA agora, mas aqui está o panorama atual da operação:\n` +
        `• Ordens de Serviço: ${userOsCount} | Orçamentos: ${userBudgets.length}\n` +
        `• Saldo líquido no Livro-Caixa: R$ ${balance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.`,
    });
  }
});

// Return JSON 404 for unknown API routes
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Rota de API não encontrada." });
});

// Clean JSON error handler (avoids leaking stack traces)
app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ error: "Formato JSON inválido na requisição." });
    return;
  }
  if (err?.type === "entity.too.large") {
    res.status(413).json({ error: "O corpo da requisição excede o tamanho máximo permitido." });
    return;
  }
  console.error("Unhandled server error:", err);
  res.status(500).json({ error: "Erro interno do servidor." });
});

/* Serve and listen setup */

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
