export interface UserProfile {
  id: string;
  name: string;
  email: string;
  companyName: string;
  phone: string;
  lgpdConsent: boolean;
  lgpdConsentDate: string;
  onboarded: boolean;
}

export interface ServiceOrder {
  id: string;
  userId: string;
  title: string;
  clientName: string;
  description: string;
  category: "manutencao" | "instalacao" | "reparo" | "consultoria" | "outros";
  status: "aberta" | "em_andamento" | "concluida" | "cancelada";
  priority: "baixa" | "media" | "alta";
  createdAt: string;
  updatedAt: string;
  photos: Array<{
    name: string;
    url: string;
    size: string;
  }>;
  documents: Array<{
    name: string;
    url: string;
    size: string;
    type: string;
  }>;
}

export interface Budget {
  id: string;
  userId: string;
  clientId: string;
  clientName: string;
  title: string;
  
  // Logistics cost breakdown
  originAddress: string;
  destinationAddress: string;
  distanceKm: number; // Distância de Ida (km)
  distanceVoltaKm?: number; // Distância de Volta (km)
  durationIdaText?: string; // Tempo de Ida (formatado com trânsito)
  durationVoltaText?: string; // Tempo de Volta (formatado com trânsito)
  costPerKm: number;
  tollFees: number;
  driverDailyRate: number;
  executionDays: number;
  additionalFees: number;
  
  // Labor details
  serviceHourRate: number;
  estimatedHours: number;
  materialCosts: number;
  
  // Totals
  logisticsTotal: number;
  servicesTotal: number;
  grandTotal: number;
  
  // Document template options
  templateType: "padrao" | "corporativo" | "urgente";
  generatedDocUrl?: string;
  generatedDocText?: string;
  
  // Status & Timing
  status: "rascunho" | "enviado" | "aprovado" | "faturado";
  createdAt: string;
  adendos?: BudgetAddendum[];
}

export interface BudgetAddendum {
  id: string;
  description: string;
  extraHours: number;
  pricePerHour: number;
  extraMaterials: number;
  extraLogistics: number;
  totalValue: number;
  generatedDocText: string;
  createdAt: string;
}

export interface Transaction {
  id: string;
  userId: string;
  description: string;
  amount: number;
  type: "receita" | "despesa";
  category: "servicos" | "combustivel" | "hospedagem" | "ferramentas" | "materiais" | "pedagio" | "alimentacao" | "outros";
  date: string;
  osId?: string; // Optional links to OS
  budgetId?: string; // Optional links to budgeted contract
}

export interface FinancialSummary {
  balance: number;
  totalRevenue: number;
  totalExpenses: number;
  monthlyBreakdown: Array<{
    month: string;
    revenue: number;
    expenses: number;
  }>;
  categoryBreakdown: Array<{
    category: string;
    value: number;
    type: "receita" | "despesa";
  }>;
}

export interface AICostAnalysis {
  optimizations: string[];
  riskAssessment: string;
  suggestedMarkup: number;
  negotiationTips: string;
  draftEmail: string;
}
