import React, { useState } from "react";
import { UserProfile } from "../types";
import { ShieldCheck, Info, ArrowRight, Building, Mail, Phone, User, CheckSquare, Square } from "lucide-react";

interface OnboardingProps {
  onSuccess: (user: UserProfile) => void;
}

export default function Onboarding({ onSuccess }: OnboardingProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");
  const [lgpdConsent, setLgpdConsent] = useState(false);
  const [viewFullTerms, setViewFullTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!name.trim() || !email.trim()) {
      setErrorMsg("Nome e e-mail corporativo são obrigatórios.");
      return;
    }

    if (!lgpdConsent) {
      setErrorMsg("Você precisa aceitar os termos de consentimento da LGPD.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/cadastro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, companyName, phone, lgpdConsent }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Ocorreu um erro no cadastro.");
      }

      const user = await res.json();
      onSuccess(user);
    } catch (err: any) {
      setErrorMsg(err.message || "Erro de conexão com o servidor.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="onboarding-view" className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center items-center gap-2 mb-2">
          <div className="w-8 h-8 bg-blue-600 text-white rounded flex items-center justify-center font-bold font-mono text-base shadow-sm">O</div>
          <span className="text-xl font-bold tracking-tight text-slate-900">Otton Automation</span>
        </div>
        <h2 className="text-center text-2xl font-bold text-slate-900 tracking-tight">
          Gestão e Automação de Documentos
        </h2>
        <p className="mt-1 text-center text-sm text-slate-500">
          Onboarding seguro & conformidade LGPD
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-xl">
        <div className="bg-white py-8 px-4 shadow-sm border border-slate-200 rounded-xl sm:px-10">
          {errorMsg && (
            <div id="onboarding-error" className="mb-4 bg-red-50 text-red-700 p-3 rounded-lg text-sm border border-red-200">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Nome Completo</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    id="input-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Fernando Nunes"
                    className="pl-10 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 sm:text-sm shadow-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">E-mail Corporativo</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    id="input-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nome@empresa.com"
                    className="pl-10 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 sm:text-sm shadow-xs"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Nome da Empresa</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Building className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    id="input-company"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Ex: Auditoria Industrial Ltda"
                    className="pl-10 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 sm:text-sm shadow-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Telefone / WhatsApp</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Phone className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    id="input-phone"
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+55 (31) 99999-9999"
                    className="pl-10 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 sm:text-sm shadow-xs"
                  />
                </div>
              </div>
            </div>

            {/* LGPD Consent Section */}
            <div id="lgpd-consent-box" className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-left">
              <div className="flex items-start">
                <div className="flex items-center h-5 mt-0.5">
                  <button
                    id="btn-agree-lgpd"
                    type="button"
                    onClick={() => setLgpdConsent(!lgpdConsent)}
                    className="text-slate-900 focus:outline-none"
                  >
                    {lgpdConsent ? (
                      <ShieldCheck className="w-5 h-5 text-emerald-600 fill-emerald-50" />
                    ) : (
                      <div className="w-5 h-5 border border-slate-400 rounded bg-white hover:border-blue-500 transition-colors" />
                    )}
                  </button>
                </div>
                <div className="ml-3 text-sm">
                  <label className="font-semibold text-slate-800 cursor-pointer" onClick={() => setLgpdConsent(!lgpdConsent)}>
                    Consentimento de Tratamento de Dados (LGPD)
                  </label>
                  <p className="text-slate-500 text-xs mt-0.5">
                    Aceito que meus dados profissionais, ordens de serviço e documentos gerados sejam armazenados temporariamente para fins de automação contratual logística de acordo com a Lei 13.709/2018.
                  </p>
                </div>
              </div>

              <div className="mt-3 text-right">
                <button
                  type="button"
                  id="btn-toggle-lgpd-details"
                  onClick={() => setViewFullTerms(!viewFullTerms)}
                  className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5" />
                  {viewFullTerms ? "Ocultar Política Detalhada" : "Ver Política de Privacidade Completa"}
                </button>
              </div>

              {viewFullTerms && (
                <div id="lgpd-details-drawer" className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-600 space-y-2 leading-relaxed">
                  <p>
                    <strong>1. Finalidade do Tratamento:</strong> Processamos informações cadastrais exclusivamente para personalização de contratos de prestação de serviços logísticos, geração de orçamentos e relatórios técnicos.
                  </p>
                  <p>
                    <strong>2. Direitos do Titular (Art. 18 LGPD):</strong> Você poderá, a qualquer momento via painel da plataforma, solicitar a confirmação da existência do tratamento, acesso, correção de dados incompletos ou eliminação definitiva dos registros de transações de sua conta.
                  </p>
                  <p>
                    <strong>3. Armazenamento Seguro:</strong> Todas as fotos, recibos e documentos anexados são codificados internamente no servidor em sandboxes dedicadas de acesso restrito.
                  </p>
                </div>
              )}
            </div>

            <div>
              <button
                type="submit"
                id="btn-submit-onboarding"
                disabled={loading}
                className="w-full inline-flex justify-center items-center py-2.5 px-4 border border-transparent rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600 cursor-pointer disabled:opacity-50 transition-colors"
              >
                {loading ? (
                  <span>Processando Onboarding...</span>
                ) : (
                  <>
                    <span>Entrar na Plataforma</span>
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
