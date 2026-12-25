import React, { useState } from "react";
import { FinancialSummary, Transaction } from "../types";
import { Plus, Trash2, ArrowUpRight, ArrowDownRight, TrendingUp, Filter, Calendar, FolderOpen, AlertCircle, RefreshCw } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts";

interface FinancialTabProps {
  summary: FinancialSummary;
  transactions: Transaction[];
  onTransactionUpdated: () => void;
}

export default function FinancialTab({ summary, transactions, onTransactionUpdated }: FinancialTabProps) {
  const [filterType, setFilterType] = useState<"todos" | "receita" | "despesa">("todos");
  const [isInserting, setIsInserting] = useState(false);
  const [loading, setLoading] = useState(false);

  // Form states
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"receita" | "despesa">("despesa");
  const [category, setCategory] = useState<Transaction["category"]>("combustivel");
  const [errorMsg, setErrorMsg] = useState("");

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const parsedAmount = parseFloat(amount);
    if (!description.trim() || isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg("Insira uma descrição válida e um valor positivo superior a zero.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/transacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description, amount: parsedAmount, type, category }),
      });

      if (!res.ok) {
        throw new Error("Erro de servidor ao publicar transação.");
      }

      setDescription("");
      setAmount("");
      setIsInserting(false);
      onTransactionUpdated();
    } catch (err: any) {
      setErrorMsg(err.message || "Conexão falhou.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir perpetuamente este registro da auditoria financeira?")) return;

    try {
      const res = await fetch(`/api/transacoes/${id}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Erro ao excluir transação.");
      onTransactionUpdated();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const filteredTransactions = transactions.filter((t) => {
    if (filterType === "todos") return true;
    return t.type === filterType;
  });

  const getCategoryTranslation = (cat: string) => {
    switch (cat) {
      case "servicos": return "Serviços Cobertos";
      case "combustivel": return "Combustível / Diesel";
      case "hospedagem": return "Hospedagem Técnica";
      case "ferramentas": return "Equipamento / Softwares";
      case "materiais": return "Materiais de Reposição";
      case "pedagio": return "Pedágio / Tarifas";
      case "alimentacao": return "Alimentação de Campo";
      default: return "Despesas Gerais";
    }
  };

  return (
    <div id="financial-ledger-workspace" className="space-y-6 text-left">
      
      {/* HEADER CONTROLS */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Histórico de Caixa & Lançamentos</h1>
          <p className="text-slate-500 text-sm">Controle contábil de receitas contratuais e repasses de viagem.</p>
        </div>
        
        <button
          id="btn-trigger-add-tx"
          onClick={() => setIsInserting(true)}
          className="inline-flex items-center px-4 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-md cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          Lançar Operação
        </button>
      </div>

      {/* QUICK STATS CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        <div className="bg-white border border-slate-200 p-5 rounded-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Saldo em Caixa</span>
            <h3 className={`text-2xl font-black font-mono ${summary.balance >= 0 ? "text-slate-900" : "text-red-600"}`}>
              R$ {summary.balance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </h3>
            <span className="text-[10px] text-slate-400 block font-medium">Balanço líquido de receitas contra perdas</span>
          </div>
          <div className={`p-3 rounded-lg ${summary.balance >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Receitas Totais</span>
            <h3 className="text-2xl font-black text-emerald-700 font-mono">
              R$ {summary.totalRevenue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </h3>
            <span className="text-[10px] text-slate-400 block font-medium">Entradas oriundas de orçamentos faturados</span>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-700 rounded-lg">
            <ArrowUpRight className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Despesas de Campo</span>
            <h3 className="text-2xl font-black text-red-600 font-mono">
              R$ {summary.totalExpenses.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </h3>
            <span className="text-[10px] text-slate-400 block font-medium">Faturamento logístico focado nas rodagens</span>
          </div>
          <div className="p-3 bg-red-50 text-red-700 rounded-lg">
            <ArrowDownRight className="w-6 h-6" />
          </div>
        </div>

      </div>

      {/* RECHARTS FINANCIAL VISUALIZATIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-1 gap-6 bg-white p-6 border border-slate-200 rounded-xl">
        <h3 className="font-bold text-slate-900 text-base mb-4">Evolução Mensal de Fluxo Financeiro (R$)</h3>
        <div className="w-full h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={summary.monthlyBreakdown} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={{ stroke: "#e2e8f0" }} />
              <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={{ stroke: "#e2e8f0" }} />
              <Tooltip
                contentStyle={{ backgroundColor: "#0f172a", borderRadius: "8px", border: "none", color: "#f8fafc" }}
                itemStyle={{ fontSize: 12 }}
                labelStyle={{ fontSize: 12, fontWeight: "bold", marginBottom: 4 }}
              />
              <Legend wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
              <Bar dataKey="revenue" name="Receitas (Entradas)" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expenses" name="Despesas (Saídas)" fill="#f43f5e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* MODAL / BOX INSERTION */}
      {isInserting && (
        <div id="box-add-transaction" className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 text-base">Registrar Novo Lançamento Financeiro</h3>
            <button id="btn-cancel-tx-modal" onClick={() => setIsInserting(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
              Fechar
            </button>
          </div>

          {errorMsg && (
            <div className="bg-red-50 text-red-700 p-2.5 rounded-lg text-xs flex items-center gap-1">
              <AlertCircle className="w-4 h-4" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleAddTransaction} className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100 shadow-xs">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Descrição</label>
              <input
                id="tx-form-desc"
                type="text"
                required
                placeholder="Ex: Compra de mangueira hidráulica de reposição"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="block w-full rounded border border-slate-300 bg-white p-2 text-slate-900 text-xs focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 shadow-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Valor do lançamento (R$)</label>
              <input
                id="tx-form-val"
                type="number"
                step="0.01"
                required
                placeholder="Ex: 124.50"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="block w-full rounded border border-slate-300 bg-white p-2 text-slate-900 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 shadow-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Direcionamento</label>
              <div className="grid grid-cols-2 gap-1 bg-white border border-slate-200 p-0.5 rounded">
                <button
                  type="button"
                  onClick={() => setType("receita")}
                  className={`text-[10px] font-bold py-1.5 rounded text-center cursor-pointer transition-colors ${
                    type === "receita" ? "bg-emerald-600 text-white shadow-xs" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Receita
                </button>
                <button
                  type="button"
                  onClick={() => setType("despesa")}
                  className={`text-[10px] font-bold py-1.5 rounded text-center cursor-pointer transition-colors ${
                    type === "despesa" ? "bg-red-600 text-white shadow-xs" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Despesa
                </button>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Categoria Contábil</label>
              <select
                id="tx-form-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                className="block w-full rounded border border-slate-300 bg-white p-2 text-slate-900 text-xs focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 shadow-xs"
              >
                <option value="combustivel">Faturamento: Diesel e Combustíveis</option>
                <option value="pedagio">Logística: Pedágios Rodoviários</option>
                <option value="servicos">Engenharia: Faturamento de Serviços</option>
                <option value="materiais">Peças de Reposição e Hardware</option>
                <option value="ferramentas">Ferramental técnico e Licenças de Software</option>
                <option value="hospedagem">Diárias de Hospedagem Comercial</option>
                <option value="alimentacao">Refeições Técnicas em Campo</option>
                <option value="outros">Outros Lançamentos Operacionais</option>
              </select>
            </div>

            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                id="btn-confirm-add-tx"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold rounded text-xs py-2 h-9 cursor-pointer disabled:opacity-50 transition-colors shadow-md"
              >
                {loading ? "Registrando no Livro-caixa..." : "Efetuar Lançamento"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FILTER BUTTONS & DATATABLE */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-50">
          <span className="font-bold text-slate-800 text-sm">Controle de Livro-caixa Detalhado</span>
          
          <div className="flex gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              id="filter-todos"
              onClick={() => setFilterType("todos")}
              className={`text-xs px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
                filterType === "todos" ? "bg-white text-blue-600 shadow-xs ring-1 ring-slate-100" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Exibir Todas
            </button>
            <button
              id="filter-receitas"
              onClick={() => setFilterType("receita")}
              className={`text-xs px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
                filterType === "receita" ? "bg-white text-emerald-600 shadow-xs ring-1 ring-slate-100" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Receitas
            </button>
            <button
              id="filter-despesas"
              onClick={() => setFilterType("despesa")}
              className={`text-xs px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
                filterType === "despesa" ? "bg-white text-red-600 shadow-xs ring-1 ring-slate-100" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Despesas
            </button>
          </div>
        </div>

        {/* LEDGER DATATABLE */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50 text-left">
              <tr>
                <th scope="col" className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Lançamento / Descrição</th>
                <th scope="col" className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Categoria</th>
                <th scope="col" className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Acontecimento</th>
                <th scope="col" className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Montante Financeiro</th>
                <th scope="col" className="relative px-5 py-3"></th>
              </tr>
            </thead>
            
            <tbody className="bg-white divide-y divide-slate-100 font-sans text-xs">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-400 font-medium">
                    Nenhum lançamento corresponde ao filtro ativo.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/50">
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${tx.type === "receita" ? "bg-emerald-500" : "bg-red-500"}`} />
                        <div>
                          <div className="flex items-center flex-wrap gap-1.5">
                            <span className="font-semibold text-slate-900">{tx.description}</span>
                            {tx.budgetId && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[8px] font-black uppercase font-mono tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                                🔗 {tx.budgetId}
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 font-mono">Registro: {tx.id}</p>
                        </div>
                      </div>
                    </td>
                    
                    <td className="px-5 py-4 whitespace-nowrap text-slate-600 font-medium">
                      <div className="flex items-center gap-1.5">
                        <FolderOpen className="w-3.5 h-3.5 text-slate-400" />
                        <span>{getCategoryTranslation(tx.category)}</span>
                      </div>
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap text-slate-500 font-mono">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{new Date(tx.date).toLocaleDateString("pt-BR")}</span>
                      </div>
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap font-semibold font-mono text-sm text-right">
                      <span className={tx.type === "receita" ? "text-emerald-700" : "text-slate-800"}>
                        {tx.type === "receita" ? "+" : "-"} R$ {tx.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </span>
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button
                        title="Remover transação"
                        onClick={() => handleDeleteTransaction(tx.id)}
                        className="text-red-400 hover:text-red-700 transition-colors p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

      </div>

    </div>
  );
}
