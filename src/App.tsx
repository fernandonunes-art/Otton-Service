import React, { useState, useEffect } from "react";
import { UserProfile, ServiceOrder, Budget, FinancialSummary, Transaction } from "./types";
import Onboarding from "./components/Onboarding";
import ServiceOrdersTab from "./components/ServiceOrdersTab";
import LogisticsTab from "./components/LogisticsTab";
import FinancialTab from "./components/FinancialTab";
import { LogOut, FileText, LayoutDashboard, Truck, TrendingUp, HelpCircle, LogIn, Key, Sparkles, X, Send } from "lucide-react";

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab2] = useState<"os" | "logistics" | "finance">("os");
  const [fetchingUser, setFetchingUser] = useState(true);

  // Core API states
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [summary, setSummary] = useState<FinancialSummary>({
    balance: 0,
    totalRevenue: 0,
    totalExpenses: 0,
    monthlyBreakdown: [],
    categoryBreakdown: [],
  });
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // AI Assistant Panel
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiChat, setAiChat] = useState<Array<{ sender: "user" | "bot"; text: string }>>([
    { sender: "bot", text: "Olá! Sou seu assessor financeiro e logístico integrado. Posso ajudar a planejar rotas, avaliar custos, revisar contratos de OS ou responder sobre a legislação LGPD. Que tal analisar uma OS de rotina?" },
  ]);
  const [aiThinking, setAiThinking] = useState(false);

  const fetchSession = async () => {
    try {
      const res = await fetch("/api/me");
      if (res.ok) {
        const data = await res.json();
        if (data.onboarded) {
          setUser(data);
        }
      }
    } catch (e) {
      console.warn("No active session found, falling back to onboarding.", e);
    } finally {
      setFetchingUser(false);
    }
  };

  const fetchOS = async () => {
    try {
      const res = await fetch("/api/os");
      if (res.ok) {
        setOrders(await res.json());
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchBudgets = async () => {
    try {
      const res = await fetch("/api/orcamentos");
      if (res.ok) {
        setBudgets(await res.json());
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchFinance = async () => {
    try {
      const res = await fetch("/api/financeiro/resumo");
      if (res.ok) {
        setSummary(await res.json());
      }
      const tRes = await fetch("/api/transacoes");
      if (tRes.ok) {
        setTransactions(await tRes.json());
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchSession();
  }, []);

  useEffect(() => {
    if (user) {
      fetchOS();
      fetchBudgets();
      fetchFinance();
    }
  }, [user]);

  const handleOnboardingSuccess = (newUser: UserProfile) => {
    setUser(newUser);
    setActiveTab2("os");
  };

  const handleLogout = () => {
    setUser(null);
  };

  const handleAskAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim() || aiThinking) return;

    const userMsg = aiPrompt;
    setAiChat((prev) => [...prev, { sender: "user", text: userMsg }]);
    setAiPrompt("");
    setAiThinking(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMsg }),
      });

      if (res.ok) {
        const data = await res.json();
        const adviceText = data.reply || "Não foi possível recuperar a análise do chat.";
        setAiChat((prev) => [...prev, { sender: "bot", text: adviceText }]);
      } else {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Falha ao consultar assistente.");
      }
    } catch (error: any) {
      setAiChat((prev) => [
        ...prev,
        { sender: "bot", text: error?.message || "Peço desculpas, não consegui contatar o servidor do assistente agora." },
      ]);
    } finally {
      setAiThinking(false);
    }
  };

  if (fetchingUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center">
        <div className="w-8 h-8 rounded-full border-2 border-slate-900 border-t-transparent animate-spin" />
        <span className="text-slate-500 text-xs font-mono mt-3">Carregando perfil e segurança do portal...</span>
      </div>
    );
  }

  if (!user) {
    return <Onboarding onSuccess={handleOnboardingSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      
      {/* ENTERPRISE APP HEADER */}
      <header className="bg-slate-900 text-white shadow-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex justify-between items-center">
          
          {/* Logo / Title */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center text-white font-black font-mono text-base">O</div>
            <div className="text-left leading-tight">
              <span className="block text-base font-bold tracking-tight text-white font-sans">Otton Automation</span>
              <span className="block text-[9px] text-slate-400 font-mono font-medium tracking-widest uppercase">{user.companyName || "Auditoria & Engenharia"}</span>
            </div>
          </div>

          {/* Tab Navigation Center */}
          <nav className="hidden md:flex gap-1 bg-slate-800/70 p-1.5 rounded-lg border border-slate-800">
            <button
              id="header-nav-os"
              onClick={() => setActiveTab2("os")}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase rounded-md tracking-wider transition-all cursor-pointer ${
                activeTab === "os" ? "bg-slate-800 text-white font-semibold shadow-inner" : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
              }`}
            >
              <FileText className="w-4 h-4 text-blue-500" />
              Ordens de Serviço (OS)
            </button>
            <button
              id="header-nav-logistics"
              onClick={() => setActiveTab2("logistics")}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase rounded-md tracking-wider transition-all cursor-pointer ${
                activeTab === "logistics" ? "bg-slate-800 text-white font-semibold shadow-inner" : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
              }`}
            >
              <Truck className="w-4 h-4 text-orange-400" />
              Orçamentos & Rotas
            </button>
            <button
              id="header-nav-finance"
              onClick={() => setActiveTab2("finance")}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase rounded-md tracking-wider transition-all cursor-pointer ${
                activeTab === "finance" ? "bg-slate-800 text-white font-semibold shadow-inner" : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
              }`}
            >
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Livro-Caixa
            </button>
          </nav>

          {/* User Section / Logout */}
          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <span className="block text-xs font-bold text-slate-200">{user.name}</span>
              <span className="block text-[9px] font-mono text-slate-400">{user.email}</span>
            </div>
            
            <button
              id="btn-logout"
              title="Encerrar sessão de trabalho"
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-red-400 transition-colors border border-slate-800 hover:border-red-400/20 rounded-lg bg-slate-800/70 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

        </div>
      </header>

      {/* MOBILE NAV BAR */}
      <div className="md:hidden block bg-slate-900 border-t border-slate-800 p-2 text-white">
        <div className="grid grid-cols-3 gap-1">
          <button
            onClick={() => setActiveTab2("os")}
            className={`py-2 text-[10px] font-bold uppercase text-center rounded ${
              activeTab === "os" ? "bg-slate-800 text-white" : "text-slate-400"
            }`}
          >
            Ordem de Serviço
          </button>
          <button
            onClick={() => setActiveTab2("logistics")}
            className={`py-2 text-[10px] font-bold uppercase text-center rounded ${
              activeTab === "logistics" ? "bg-slate-800 text-white" : "text-slate-400"
            }`}
          >
            Orçamentos
          </button>
          <button
            onClick={() => setActiveTab2("finance")}
            className={`py-2 text-[10px] font-bold uppercase text-center rounded ${
              activeTab === "finance" ? "bg-slate-800 text-white" : "text-slate-400"
            }`}
          >
            Livro-Caixa
          </button>
        </div>
      </div>

      {/* CORE WORKSPACE CONTENT */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {activeTab === "os" && (
          <ServiceOrdersTab
            orders={orders}
            onOrderCreated={fetchOS}
            onUploadSuccess={fetchOS}
          />
        )}

        {activeTab === "logistics" && (
          <LogisticsTab
            budgets={budgets}
            onBudgetCreated={() => {
              fetchBudgets();
              fetchFinance(); // Approve status updates ledger transactions as well
            }}
          />
        )}

        {activeTab === "finance" && (
          <FinancialTab
            summary={summary}
            transactions={transactions}
            onTransactionUpdated={fetchFinance}
          />
        )}

      </main>

      {/* FLOATING CHAT HELPER - INTEL ASSISTANT */}
      <div className="fixed bottom-6 right-6 z-40">
        <button
          id="btn-trigger-ai-assistant"
          onClick={() => setIsAiOpen(!isAiOpen)}
          className="bg-blue-600 hover:bg-blue-700 text-white p-3.5 rounded-full shadow-lg border border-blue-500/20 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
        >
          {isAiOpen ? <X className="w-5 h-5" /> : <Sparkles className="w-5 h-5 text-yellow-300 fill-yellow-300 animate-pulse" />}
        </button>

        {isAiOpen && (
          <div id="ai-chat-box" className="absolute bottom-16 right-0 w-[350px] bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col z-50 text-left">
            <div className="bg-slate-900 p-4 text-white flex justify-between items-center border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-yellow-300 fill-yellow-300" />
                <span className="font-bold text-sm tracking-tight text-white">Otton AI • Assistente</span>
              </div>
              <span className="text-[9px] font-mono text-emerald-400 uppercase tracking-widest bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-500/20">Ativo</span>
            </div>

            {/* MESSAGE HISTORY */}
            <div className="flex-1 p-4 space-y-3.5 max-h-[280px] overflow-y-auto bg-slate-50 text-xs">
              {aiChat.map((msg, index) => (
                <div key={index} className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`p-2.5 rounded-xl max-w-[85%] whitespace-pre-line leading-relaxed shadow-xs ${
                      msg.sender === "user" ? "bg-blue-600 text-white font-medium" : "bg-white text-slate-800 border border-slate-100"
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {aiThinking && (
                <div className="flex justify-start">
                  <div className="bg-white text-slate-400 p-2.5 rounded-xl border border-slate-200 shadow-xs italic animate-pulse">
                    Gemini AI analisando contexto comercial...
                  </div>
                </div>
              )}
            </div>

            {/* SEND FORM */}
            <form onSubmit={handleAskAI} className="p-2 border-t border-slate-200 bg-white flex gap-2">
              <input
                id="ai-prompt-input"
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Pergunte sobre logística, caixa ou LGPD..."
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 shadow-xs"
              />
              <button
                type="submit"
                id="ai-send-btn"
                disabled={aiThinking || !aiPrompt.trim()}
                className="bg-blue-600 text-white p-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center cursor-pointer transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* FOOTER GENERAL LEGAL WARRANTY */}
      <footer className="bg-white border-t border-slate-200 py-6 text-slate-400 text-xs text-center font-mono">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-1">
          <p>© {new Date().getFullYear()} Otton Controle de Documentos Ltda. Todos os direitos reservados.</p>
          <p>Conformidade estrita com a Lei Geral de Proteção de Dados (LGPD) • Criptografia TLS de Transações.</p>
        </div>
      </footer>

    </div>
  );
}
