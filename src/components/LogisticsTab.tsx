import React, { useState, useEffect, useRef } from "react";
import { Budget } from "../types";
import { 
  Calculator, Download, Copy, Printer, Sparkles, Send, 
  CheckCircle, MapPin, DollarSign, RefreshCw, AlertTriangle, 
  Mail, Navigation 
} from "lucide-react";
import { APIProvider, useMapsLibrary } from "@vis.gl/react-google-maps";
import { jsPDF } from "jspdf";

// Retrieve the Google Maps Platform Key from the defining environment variables
const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  "";

const hasValidKey = Boolean(API_KEY) && 
                    API_KEY !== "YOUR_API_KEY" && 
                    API_KEY !== "MY_GOOGLE_MAPS_API_KEY" &&
                    API_KEY !== "YOUR_GOOGLE_MAPS_API_KEY" &&
                    API_KEY !== "dummy-key" &&
                    API_KEY.trim() !== "";

interface LogisticsTabProps {
  budgets: Budget[];
  onBudgetCreated: () => void;
}

export default function LogisticsTab({ budgets, onBudgetCreated }: LogisticsTabProps) {
  if (!hasValidKey) {
    return (
      <LogisticsTabContent 
        budgets={budgets} 
        onBudgetCreated={onBudgetCreated} 
        hasValidKey={false} 
      />
    );
  }

  return (
    <APIProvider apiKey={API_KEY} version="weekly" language="pt-BR">
      <LogisticsTabContent 
        budgets={budgets} 
        onBudgetCreated={onBudgetCreated} 
        hasValidKey={true} 
      />
    </APIProvider>
  );
}

function LogisticsTabContent({ 
  budgets, 
  onBudgetCreated, 
  hasValidKey 
}: LogisticsTabProps & { hasValidKey: boolean }) {
  const [selectedBudget, setSelectedBudget] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTabSub, setActiveTabSub] = useState<"calculator" | "proposal">("calculator");

  // State for the text editor and currently viewed text/timeline
  const [viewingSource, setViewingSource] = useState<"original" | string>("original"); // "original" or an adendo id
  const [viewingText, setViewingText] = useState("");
  
  // Extra services form states
  const [showExtraForm, setShowExtraForm] = useState(false);
  const [extraDescription, setExtraDescription] = useState("");
  const [extraHours, setExtraHours] = useState("");
  const [extraPricePerHour, setExtraPricePerHour] = useState("");
  const [extraMaterials, setExtraMaterials] = useState("");
  const [extraLogistics, setExtraLogistics] = useState("");
  const [generatingAdendo, setGeneratingAdendo] = useState(false);

  // Input states
  const [clientName, setClientName] = useState("");
  const [title, setTitle] = useState("");
  const [originAddress, setOriginAddress] = useState("Belo Horizonte, MG");
  const [destinationAddress, setDestinationAddress] = useState("Sete Lagoas, MG");
  
  // Real-time Traffic states
  const [distanceKm, setDistanceKm] = useState<number>(75);
  const [distanceVoltaKm, setDistanceVoltaKm] = useState<number>(75);
  const [durationIdaText, setDurationIdaText] = useState<string>("1h 15 min");
  const [durationVoltaText, setDurationVoltaText] = useState<string>("1h 15 min");

  const [costPerKm, setCostPerKm] = useState(3.5);
  const [tollFees, setTollFees] = useState(42.8);
  const [driverDailyRate, setDriverDailyRate] = useState(250);
  const [executionDays, setExecutionDays] = useState(2);
  const [additionalFees, setAdditionalFees] = useState(150);

  // Labor states
  const [serviceHourRate, setServiceHourRate] = useState(85);
  const [estimatedHours, setEstimatedHours] = useState(12);
  const [materialCosts, setMaterialCosts] = useState(1800);
  const [templateType, setTemplateType] = useState<Budget["templateType"]>("padrao");

  // Instantly computed states
  const [totals, setTotals] = useState({ logisticsTotal: 0, servicesTotal: 0, grandTotal: 0 });

  // Autocomplete prediction state managers
  const placesLib = useMapsLibrary("places");
  const [autocompleteService, setAutocompleteService] = useState<google.maps.places.AutocompleteService | null>(null);
  const [originPredictions, setOriginPredictions] = useState<google.maps.places.AutocompletePrediction[]>([]);
  const [destPredictions, setDestPredictions] = useState<google.maps.places.AutocompletePrediction[]>([]);
  const [showOriginDropdown, setShowOriginDropdown] = useState(false);
  const [showDestDropdown, setShowDestDropdown] = useState(false);
  const [calculatingRoutes, setCalculatingRoutes] = useState(false);
  const [routeCalcError, setRouteCalcError] = useState<string | null>(null);

  // Initialize Autocomplete Service
  useEffect(() => {
    if (placesLib) {
      setAutocompleteService(new placesLib.AutocompleteService());
    }
  }, [placesLib]);

  // Sync viewed document and clear form when selection shifts
  useEffect(() => {
    if (selectedBudget) {
      setViewingSource("original");
      setViewingText(selectedBudget.generatedDocText || "");
      setExtraPricePerHour(String(selectedBudget.serviceHourRate || 85));
    } else {
      setViewingSource("original");
      setViewingText("");
    }
    setShowExtraForm(false);
    setExtraDescription("");
    setExtraHours("");
    setExtraMaterials("");
    setExtraLogistics("");
  }, [selectedBudget]);

  const handleSwitchTimelineSource = (source: "original" | string, text: string) => {
    setViewingSource(source);
    setViewingText(text);
  };

  const handleAddExtraServico = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBudget) return;
    if (!extraDescription.trim()) {
      alert("Por favor, descreva a justificativa e os serviços extras.");
      return;
    }
    
    setGeneratingAdendo(true);
    try {
      const res = await fetch(`/api/orcamentos/${selectedBudget.id}/adendo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: extraDescription,
          extraHours: parseFloat(extraHours) || 0,
          pricePerHour: parseFloat(extraPricePerHour) || selectedBudget.serviceHourRate || 0,
          extraMaterials: parseFloat(extraMaterials) || 0,
          extraLogistics: parseFloat(extraLogistics) || 0,
        }),
      });
      
      if (!res.ok) {
        throw new Error("Erro de servidor ao processar o adendo comercial por IA.");
      }
      
      const data = await res.json();
      // Refetches parent lists
      onBudgetCreated();
      
      // Update our local state
      const updatedBudget = data.budget;
      setSelectedBudget(updatedBudget);
      
      // Switch screen display to newly generated adendo
      const newlyCreatedAdendo = data.adendo;
      setViewingSource(newlyCreatedAdendo.id);
      setViewingText(newlyCreatedAdendo.generatedDocText);
      
      // Clear form
      setShowExtraForm(false);
      setExtraDescription("");
      setExtraHours("");
      setExtraMaterials("");
      setExtraLogistics("");
      
      alert("Termo Aditivo gerado com sucesso por Inteligência Artificial e lançado no Livro Caixa!");
    } catch (err: any) {
      alert(err.message || "Falha técnica ao emitir termo aditivo.");
    } finally {
      setGeneratingAdendo(false);
    }
  };

  const handleDownloadPDF = (title: string, text: string) => {
    try {
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
      });
      
      const safeName = title.toLowerCase().replace(/[^a-z0-9]/g, "_") + "_" + (viewingSource === "original" ? "contrato" : "adendo") + ".pdf";
      
      // Professional Top Header Banner
      doc.setFillColor(15, 23, 42); // slate-900 bg
      doc.rect(0, 0, 210, 32, "F");
      
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.text("OTTON AUTOMATION • PORTAL COOPERATIVO LOGÍSTICO", 15, 14);
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text("ACOMPANHAMENTO DO ENGENHEIRO E TERMOS COMERCIAIS LGPD", 15, 22);
      doc.text(`DATA DA SOLICITAÇÃO: ${new Date().toLocaleDateString("pt-BR")}`, 145, 14);
      doc.text(`IDENTIFICADOR: ${selectedBudget?.id} • SEÇÃO: ${viewingSource.toUpperCase()}`, 145, 22);
      
      doc.setDrawColor(226, 232, 240); // slate-200 border
      doc.line(0, 32, 210, 32);
      
      // Add body text
      doc.setTextColor(30, 41, 59); // slate-800 text
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      
      const lines = doc.splitTextToSize(text, 180);
      let y = 45;
      const bottomMargin = 270;
      
      lines.forEach((line: string) => {
        if (y > bottomMargin) {
          doc.addPage();
          
          doc.setFillColor(15, 23, 42);
          doc.rect(0, 0, 210, 10, "F");
          doc.setTextColor(255, 255, 255);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8);
          doc.text(`PÁGINA COMPLEMENTAR • CONTRATO / ADENDO [Ref: ${selectedBudget?.id}]`, 15, 6);
          
          doc.setTextColor(30, 41, 59);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(10);
          y = 20;
        }
        doc.text(line, 15, y);
        y += 6.5;
      });
      
      doc.save(safeName);
    } catch (err) {
      console.error("Erro ao emitir documento em formato PDF:", err);
      alert("Erro ao converter em PDF. Verifique conexão.");
    }
  };

  // Recalculate preview inline
  useEffect(() => {
    const distIda = Number(distanceKm) || 0;
    const distVolta = Number(distanceVoltaKm) || 0;
    const cKm = Number(costPerKm) || 0;
    const tolls = Number(tollFees) || 0;
    const daily = Number(driverDailyRate) || 0;
    const days = Number(executionDays) || 1;
    const addFees = Number(additionalFees) || 0;
    const hRate = Number(serviceHourRate) || 0;
    const hours = Number(estimatedHours) || 0;
    const materials = Number(materialCosts) || 0;

    // Logistics Total matches actual individual Way (distIda) and Return (distVolta) parameters
    const logisticsTotal = (distIda * cKm) + (distVolta * cKm) + tolls + (daily * days) + addFees;
    const servicesTotal = (hRate * hours) + materials;
    const grandTotal = logisticsTotal + servicesTotal;

    setTotals({
      logisticsTotal: parseFloat(logisticsTotal.toFixed(2)),
      servicesTotal: parseFloat(servicesTotal.toFixed(2)),
      grandTotal: parseFloat(grandTotal.toFixed(2)),
    });
  }, [
    distanceKm,
    distanceVoltaKm,
    costPerKm,
    tollFees,
    driverDailyRate,
    executionDays,
    additionalFees,
    serviceHourRate,
    estimatedHours,
    materialCosts,
  ]);

  // Address Prediction Query Handler
  const handleOriginChange = (val: string) => {
    setOriginAddress(val);
    if (!val || val.length < 3 || !autocompleteService) {
      setOriginPredictions([]);
      return;
    }
    autocompleteService.getPlacePredictions(
      { input: val, componentRestrictions: { country: "BR" } },
      (predictions, status) => {
        if (status === "OK" && predictions) {
          setOriginPredictions(predictions);
          setShowOriginDropdown(true);
        } else {
          setOriginPredictions([]);
        }
      }
    );
  };

  const handleDestinationChange = (val: string) => {
    setDestinationAddress(val);
    if (!val || val.length < 3 || !autocompleteService) {
      setDestPredictions([]);
      return;
    }
    autocompleteService.getPlacePredictions(
      { input: val, componentRestrictions: { country: "BR" } },
      (predictions, status) => {
        if (status === "OK" && predictions) {
          setDestPredictions(predictions);
          setShowDestDropdown(true);
        } else {
          setDestPredictions([]);
        }
      }
    );
  };

  // Google Maps Distance Matrix Route and Traffic Calculator
  const calculateDistanceAndTraffic = async (origin: string, destination: string) => {
    if (!origin.trim() || !destination.trim()) return;

    setCalculatingRoutes(true);
    setRouteCalcError(null);

    // If key is missing, fall back to realistic Minas Gerais simulation so preview flows smoothly
    if (!hasValidKey) {
      setTimeout(() => {
        let km = 80;
        const normalized = destination.toLowerCase();
        if (normalized.includes("betim")) {
          km = 38;
        } else if (normalized.includes("sete lagoas")) {
          km = 75;
        } else if (normalized.includes("ipatinga")) {
          km = 220;
        } else if (normalized.includes("ouro preto")) {
          km = 98;
        } else if (normalized.includes("uberlândia")) {
          km = 540;
        } else {
          km = Math.min((origin.length + destination.length) * 3, 400) || 60;
        }
        
        const kmVolta = km + (Math.random() > 0.6 ? 2 : 0);
        setDistanceKm(km);
        setDistanceVoltaKm(kmVolta);

        const minsIda = Math.round(km * 1.1) + 12;
        const minsVolta = Math.round(kmVolta * 1.15) + 8;

        const hIda = Math.floor(minsIda / 60);
        const mIda = minsIda % 60;
        const hVolta = Math.floor(minsVolta / 60);
        const mVolta = minsVolta % 60;

        setDurationIdaText(hIda > 0 ? `${hIda} h ${mIda} min` : `${mIda} min`);
        setDurationVoltaText(hVolta > 0 ? `${hVolta} h ${mVolta} min` : `${mVolta} min`);
        
        setCalculatingRoutes(false);
      }, 1500);
      return;
    }

    if (!window.google || !window.google.maps) {
      console.warn("Google Maps SDK não carregado completamente.");
      setRouteCalcError("O SDK de mapas do Google não carregou. Certifique-se de estar conectado.");
      setCalculatingRoutes(false);
      return;
    }

    try {
      const service = new google.maps.DistanceMatrixService();

      // Partida para Chegada (Ida)
      const resIda = await new Promise<google.maps.DistanceMatrixResponse>((resolve, reject) => {
        service.getDistanceMatrix({
          origins: [origin],
          destinations: [destination],
          travelMode: google.maps.TravelMode.DRIVING,
          drivingOptions: {
            departureTime: new Date(),
            trafficModel: google.maps.TrafficModel.BEST_GUESS,
          }
        }, (result, status) => {
          if (status === "OK" && result) resolve(result);
          else reject(new Error(`Erro no cálculo de ida (${status})`));
        });
      });

      // Chegada para Partida (Volta)
      const resVolta = await new Promise<google.maps.DistanceMatrixResponse>((resolve, reject) => {
        service.getDistanceMatrix({
          origins: [destination],
          destinations: [origin],
          travelMode: google.maps.TravelMode.DRIVING,
          drivingOptions: {
            departureTime: new Date(),
            trafficModel: google.maps.TrafficModel.BEST_GUESS,
          }
        }, (result, status) => {
          if (status === "OK" && result) resolve(result);
          else reject(new Error(`Erro no cálculo de volta (${status})`));
        });
      });

      // Parse Ida
      const elIda = resIda.rows[0]?.elements[0];
      if (elIda && elIda.status === "OK") {
        const kmVal = Math.round(elIda.distance.value / 1000);
        setDistanceKm(kmVal);
        const durText = elIda.duration_in_traffic?.text || elIda.duration?.text || "N/A";
        setDurationIdaText(durText);
      } else {
        throw new Error("Endereço de partida ou chegada indisponível por via terrestre na ida.");
      }

      // Parse Volta
      const elVolta = resVolta.rows[0]?.elements[0];
      if (elVolta && elVolta.status === "OK") {
        const kmVoltaVal = Math.round(elVolta.distance.value / 1000);
        setDistanceVoltaKm(kmVoltaVal);
        const durVoltaText = elVolta.duration_in_traffic?.text || elVolta.duration?.text || "N/A";
        setDurationVoltaText(durVoltaText);
      } else {
        throw new Error("Endereço de partida ou chegada indisponível por via terrestre no retorno.");
      }

    } catch (err: any) {
      console.error("Traffic routing calculation failure:", err);
      setRouteCalcError(err?.message || "Ocorreu um erro ao conectar com o serviço do Google Distance Matrix.");
    } finally {
      setCalculatingRoutes(false);
    }
  };

  // Selector handlers for prediction dropdown lists
  const selectOriginPrediction = (prediction: google.maps.places.AutocompletePrediction) => {
    const address = prediction.description;
    setOriginAddress(address);
    setOriginPredictions([]);
    setShowOriginDropdown(false);
    calculateDistanceAndTraffic(address, destinationAddress);
  };

  const selectDestPrediction = (prediction: google.maps.places.AutocompletePrediction) => {
    const address = prediction.description;
    setDestinationAddress(address);
    setDestPredictions([]);
    setShowDestDropdown(false);
    calculateDistanceAndTraffic(originAddress, address);
  };

  // Preset Buttons (keeping the industrial locations preserved, but overlaying Maps calculation)
  const handleDestinationPreset = (dest: string) => {
    setDestinationAddress(dest);
    if (dest === "Betim, MG") {
      setTollFees(24.5);
      setExecutionDays(1);
    } else if (dest === "Sete Lagoas, MG") {
      setTollFees(42.8);
      setExecutionDays(2);
    } else if (dest === "Ipatinga, MG") {
      setTollFees(114.2);
      setExecutionDays(3);
    } else if (dest === "Ouro Preto, MG") {
      setTollFees(38.0);
      setExecutionDays(1);
    } else if (dest === "Uberlândia, MG") {
      setTollFees(324.5);
      setExecutionDays(5);
    }
    
    // Automatically trigger routing and traffic calculations
    calculateDistanceAndTraffic(originAddress, dest);
  };

  const handleGenerateBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !title.trim()) {
      alert("Por favor insira o nome do cliente e o título do escopo.");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        clientName,
        title,
        originAddress,
        destinationAddress,
        distanceKm,
        distanceVoltaKm,
        durationIdaText,
        durationVoltaText,
        costPerKm,
        tollFees,
        driverDailyRate,
        executionDays,
        additionalFees,
        serviceHourRate,
        estimatedHours,
        materialCosts,
        templateType,
      };

      const res = await fetch("/api/orcamento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error("Erro de servidor ao processar o orçamento por inteligência artificial.");
      }

      const freshBudget = await res.json();
      setSelectedBudget(freshBudget);
      onBudgetCreated();
      setActiveTabSub("proposal");

      // Reset main inputs
      setClientName("");
      setTitle("");
    } catch (err: any) {
      alert(err.message || "Erro desconhecido.");
    } finally {
      setLoading(false);
    }
  };

  const updateBudgetStatus = async (budgetId: string, newStatus: "enviado" | "aprovado" | "faturado") => {
    try {
      const res = await fetch(`/api/orcamentos/${budgetId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!res.ok) throw new Error("Erro ao atualizar status");

      const updated = await res.json();
      setSelectedBudget(updated);
      onBudgetCreated(); // Refresh parent lists
    } catch (err: any) {
      alert(err.message);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("Texto do documento copiado com sucesso para a área de transferência!");
  };

  const handleDownloadFile = (title: string, content: string) => {
    const blob = new Blob([content], { type: "application/msword;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `CONTRATO_${title.toUpperCase().replace(/\s+/g, "_")}.doc`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const getStatusBadge = (s: Budget["status"]) => {
    switch (s) {
      case "enviado":
        return <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-blue-50 text-blue-700 border border-blue-200">Enviado</span>;
      case "aprovado":
        return <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">Aprovado</span>;
      case "faturado":
        return <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">Faturado</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-slate-100 text-slate-700 border border-slate-200">Rascunho</span>;
    }
  };

  return (
    <div id="logistics-budget-workspace" className="grid grid-cols-1 xl:grid-cols-12 gap-6 text-left">
      
      {/* LEFT SIDE PANEL - LIST / FORM */}
      <div className="xl:col-span-4 space-y-4">
        
        {/* Credentials Warning Banner if no key established in AI Studio Secrets */}
        {!hasValidKey && (
          <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-xs space-y-2 text-amber-900 shadow-xs">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Chave Google Maps Não Configurada</span>
            </div>
            <p className="leading-relaxed">
              O aplicativo está rodando em <strong>modo Simulação (Dados Mock)</strong>. Para desbloquear consultas em tempo real, autocompletar exato e análise de trânsito:
            </p>
            <ol className="list-decimal pl-4 space-y-0.5 mt-1 font-mono text-[10px]">
              <li>Abra <strong>Settings</strong> (⚙️ topo direito)</li>
              <li>Vá em <strong>Secrets</strong></li>
              <li>Crie a variável <code>GOOGLE_MAPS_PLATFORM_KEY</code></li>
              <li>Cole sua chave da Google Cloud Console e dê Enter</li>
            </ol>
          </div>
        )}

        {hasValidKey && (
          <div className="bg-emerald-50/50 border border-emerald-100 p-3 rounded-xl text-[11px] text-emerald-800 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Google Maps Autocomplete & Traffic Matrix ativos no modo Produção.</span>
          </div>
        )}

        <div className="bg-white p-4 border border-slate-200 rounded-xl shadow-xs">
          <h2 className="font-bold text-slate-900 text-lg mb-3">Orçamentos Ativos</h2>
          {budgets.length === 0 ? (
            <p className="text-slate-400 text-xs py-4 text-center">Nenhum orçamento emitido ainda. Comece preenchendo a ferramenta.</p>
          ) : (
            <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
              {budgets.map((b) => (
                <div
                  key={b.id}
                  onClick={() => {
                    setSelectedBudget(b);
                    setActiveTabSub("proposal");
                  }}
                  className={`border p-3 rounded-lg text-sm cursor-pointer hover:border-blue-400 transition-all ${
                    selectedBudget?.id === b.id ? "border-blue-600 bg-blue-50/30 font-semibold" : "border-slate-200"
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] text-slate-400 font-mono">{b.id}</span>
                    {getStatusBadge(b.status)}
                  </div>
                  <h4 className="font-bold text-slate-800 truncate underline decoration-blue-500 decoration-2">{b.title}</h4>
                  <p className="text-slate-500 text-xs truncate">Cliente: {b.clientName}</p>
                  <div className="flex justify-between items-center mt-2 font-mono text-xs">
                    <span className="text-slate-400">{new Date(b.createdAt).toLocaleDateString("pt-BR")}</span>
                    <span className="font-bold text-slate-800">R$ {b.grandTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
 
        {/* Dynamic Preset Map simulator */}
        <div id="distance-calculator-widget" className="bg-white p-4 border border-slate-200 rounded-xl space-y-2 shadow-xs">
          <div className="flex items-center gap-1.5 font-bold text-slate-800 text-sm">
            <MapPin className="text-blue-600 w-4.5 h-4.5" />
            <span>Rotas e Distâncias Logísticas (MG)</span>
          </div>
          <p className="text-[11px] text-slate-500">Selecione uma rota industrial inteligente para autocompletar dados:</p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {["Betim, MG", "Sete Lagoas, MG", "Ipatinga, MG", "Ouro Preto, MG", "Uberlândia, MG"].map((city) => (
              <button
                key={city}
                onClick={() => handleDestinationPreset(city)}
                className={`text-[11px] px-2.5 py-1.5 rounded-md border font-bold transition-all ${
                  destinationAddress === city ? "bg-blue-50 border-blue-300 text-blue-700" : "bg-slate-50 text-slate-600 hover:bg-slate-100 border-slate-200"
                }`}
              >
                BH → {city.split(",")[0]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* RIGHT WORKSPACE - MAIN BOARD */}
      <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        
        {/* Navigation Tab Header */}
        <div className="flex border-b border-slate-200 bg-slate-50">
          <button
            id="tab-toggle-calc"
            onClick={() => setActiveTabSub("calculator")}
            className={`px-5 py-3.5 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
              activeTabSub === "calculator"
                ? "border-blue-600 text-blue-600 font-bold bg-white"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <Calculator className="w-4.5 h-4.5 text-blue-500" />
            Simulador Finanças & Logística
          </button>
          
          <button
            id="tab-toggle-proposal"
            disabled={!selectedBudget}
            onClick={() => setActiveTabSub("proposal")}
            className={`px-5 py-3.5 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all disabled:opacity-50 ${
              activeTabSub === "proposal"
                ? "border-blue-600 text-blue-600 font-bold bg-white"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <Sparkles className="w-4.5 h-4.5 text-yellow-500 fill-yellow-100" />
            Contrato Comercial AI
          </button>
        </div>

        {/* CONTENT TABS */}
        <div className="p-6">
          
          {/* TAB 1: CALCULATOR / FORM */}
          {activeTabSub === "calculator" && (
            <form onSubmit={handleGenerateBudget} className="space-y-6">
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Nome do Cliente Contratante</label>
                  <input
                    id="calc-client-name"
                    required
                    type="text"
                    placeholder="Ex: Petrobras Unidade Betim"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 sm:text-sm shadow-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Título do Projeto / Objeto da OS</label>
                  <input
                    id="calc-project-title"
                    required
                    type="text"
                    placeholder="Ex: Alinhamento de Alternador e Transporte Técnico"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 sm:text-sm shadow-xs"
                  />
                </div>
              </div>

              {/* Sections wrapper */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                
                {/* Section A: Logistics Costs with Google Maps Autocomplete */}
                <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-100 relative">
                  <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                    <h3 className="font-bold text-slate-900 text-sm">Dimensão Logística (Deslocamento)</h3>
                    {calculatingRoutes && (
                      <span className="text-[10px] text-blue-600 font-semibold animate-pulse flex items-center gap-1">
                        <RefreshCw className="w-3 h-3 animate-spin" />
                        Calculando rotas e trânsito...
                      </span>
                    )}
                  </div>
                  
                  {/* Address Selection with Dropdowns */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs relative">
                    {/* Origin input */}
                    <div className="relative">
                      <label className="block font-medium text-slate-600 mb-1">Origem (Partida)</label>
                      <input
                        type="text"
                        value={originAddress}
                        onChange={(e) => handleOriginChange(e.target.value)}
                        onFocus={() => setShowOriginDropdown(true)}
                        placeholder="Digite o local de origem..."
                        className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      
                      {showOriginDropdown && originPredictions.length > 0 && (
                        <div 
                          className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-[180px] overflow-y-auto z-50 text-[11px]"
                          onMouseLeave={() => setShowOriginDropdown(false)}
                        >
                          {originPredictions.map((pred) => (
                            <div
                              key={pred.place_id}
                              onClick={() => selectOriginPrediction(pred)}
                              className="p-2 hover:bg-slate-50 cursor-pointer border-b border-slate-100 text-slate-700 truncate"
                            >
                              📍 {pred.description}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Destination input */}
                    <div className="relative">
                      <label className="block font-medium text-slate-600 mb-1">Destino (Chegada)</label>
                      <input
                        type="text"
                        value={destinationAddress}
                        onChange={(e) => handleDestinationChange(e.target.value)}
                        onFocus={() => setShowDestDropdown(true)}
                        placeholder="Digite o local de destino..."
                        className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      
                      {showDestDropdown && destPredictions.length > 0 && (
                        <div 
                          className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-[180px] overflow-y-auto z-50 text-[11px]"
                          onMouseLeave={() => setShowDestDropdown(false)}
                        >
                          {destPredictions.map((pred) => (
                            <div
                              key={pred.place_id}
                              onClick={() => selectDestPrediction(pred)}
                              className="p-2 hover:bg-slate-50 cursor-pointer border-b border-slate-100 text-slate-700 truncate"
                            >
                              📍 {pred.description}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {routeCalcError && (
                    <div className="p-2 bg-red-50 text-red-700 border border-red-200 rounded text-[10px] leading-relaxed">
                      ❌ {routeCalcError}
                    </div>
                  )}

                  {!hasValidKey && (
                    <div className="p-2.5 bg-amber-50 text-amber-800 border border-amber-200 rounded text-[10px] leading-relaxed flex flex-col gap-1">
                      <span className="font-bold flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        Preenchimento de rota manual ativado (Google Maps inativo)
                      </span>
                      <span>
                        Configure a chave de API de mapas <strong>GOOGLE_MAPS_PLATFORM_KEY</strong> em <em>Settings &gt; Secrets</em> para obter buscas automáticas e distâncias em tempo real. Você pode digitar os quilômetros de rota e tempos manualmente abaixo.
                      </span>
                    </div>
                  )}

                  {/* Manual trigger for Distance Matrix calculations & feedback info */}
                  <div className="flex justify-between items-center pt-1">
                    <span className="text-[10px] text-slate-400">
                      Calcula as melhores rotas usando modelo de tráfego atualizado.
                    </span>
                    <button
                      type="button"
                      onClick={() => calculateDistanceAndTraffic(originAddress, destinationAddress)}
                      disabled={calculatingRoutes}
                      className="text-[10px] bg-blue-50 text-blue-700 border border-blue-200 px-2 py-1 rounded hover:bg-blue-100 flex items-center gap-1 font-bold disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-2.5 h-2.5 ${calculatingRoutes ? "animate-spin" : ""}`} />
                      Recalcular Roteamento
                    </button>
                  </div>

                  {/* Autopopulated Distance & Traffic inputs (User-editable!) */}
                  <div className="border-t border-slate-200 pt-3 space-y-3">
                    <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Ajuste de Rota (Preenchido Automaticamente)</span>
                    
                    {/* WAY (IDA) SECTION */}
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-slate-600 mb-1">Distância de Ida (KM)</label>
                        <input
                          type="number"
                          min="0"
                          value={distanceKm}
                          onChange={(e) => setDistanceKm(Number(e.target.value))}
                          className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 font-mono focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-600 mb-1">Tempo de Ida (Trânsito)</label>
                        <input
                          type="text"
                          value={durationIdaText}
                          onChange={(e) => setDurationIdaText(e.target.value)}
                          className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 font-mono focus:border-blue-500"
                        />
                      </div>
                    </div>

                    {/* RETURN (VOLTA) SECTION */}
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-slate-600 mb-1">Distância de Volta (KM)</label>
                        <input
                          type="number"
                          min="0"
                          value={distanceVoltaKm}
                          onChange={(e) => setDistanceVoltaKm(Number(e.target.value))}
                          className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 font-mono focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-600 mb-1">Tempo de Volta (Trânsito)</label>
                        <input
                          type="text"
                          value={durationVoltaText}
                          onChange={(e) => setDurationVoltaText(e.target.value)}
                          className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 font-mono focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* General settings */}
                  <div className="grid grid-cols-2 gap-3 text-xs pt-1 border-t border-slate-200">
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">Custo Rodagem (R$/KM)</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={costPerKm}
                        onChange={(e) => setCostPerKm(Number(e.target.value))}
                        className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">Pedágios BR (R$ Total)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={tollFees}
                        onChange={(e) => setTollFees(Number(e.target.value))}
                        className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">Diária Motorista (R$)</label>
                      <input
                        type="number"
                        min="0"
                        value={driverDailyRate}
                        onChange={(e) => setDriverDailyRate(Number(e.target.value))}
                        className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">Dias de Execução</label>
                      <input
                        type="number"
                        min="1"
                        value={executionDays}
                        onChange={(e) => setExecutionDays(Number(e.target.value))}
                        className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 text-xs">
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">Taxas Extras / Alimentação / Hospedagem (R$)</label>
                      <input
                        type="number"
                        min="0"
                        value={additionalFees}
                        onChange={(e) => setAdditionalFees(Number(e.target.value))}
                        className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 font-mono"
                      />
                    </div>
                  </div>

                </div>

                {/* Section B: Labor & Materials */}
                <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <h3 className="font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">Investimentos em Engenharia & Peças</h3>
                  
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">Valor da Hora Técnica (R$ / hora)</label>
                      <input
                        type="number"
                        min="0"
                        value={serviceHourRate}
                        onChange={(e) => setServiceHourRate(Number(e.target.value))}
                        className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">Estimativa total de horas</label>
                      <input
                        type="number"
                        min="0"
                        value={estimatedHours}
                        onChange={(e) => setEstimatedHours(Number(e.target.value))}
                        className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">Custos Logísticos c/ Matérias-Primas / Peças (R$)</label>
                      <input
                        type="number"
                        min="0"
                        value={materialCosts}
                        onChange={(e) => setMaterialCosts(Number(e.target.value))}
                        className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800 font-mono"
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">ESTILO DE CONTRATO COMERCIAL</label>
                    <div className="grid grid-cols-3 gap-1">
                      {["padrao", "corporativo", "urgente"].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setTemplateType(preset as any)}
                          className={`px-3 py-1.5 rounded border text-[10px] font-bold uppercase text-center transition-all cursor-pointer shadow-xs ${
                            templateType === preset
                              ? "bg-blue-600 text-white border-blue-600"
                              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 text-slate-700"
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

              </div>

              {/* LIVE PRICING STATS */}
              <div className="bg-slate-900 text-white p-5 rounded-xl border border-slate-800 flex flex-col md:flex-row justify-between items-center gap-4">
                <div className="flex flex-wrap gap-6 items-center w-full md:w-auto">
                  <div className="text-left">
                    <span className="block text-[10px] text-slate-400 font-mono uppercase tracking-widest">A. Total Logística (Ida + Volta)</span>
                    <span className="text-xl font-bold font-mono underline decoration-blue-500 decoration-2">R$ {totals.logisticsTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="text-left border-l border-slate-800 pl-6">
                    <span className="block text-[10px] text-slate-400 font-mono uppercase tracking-widest">B. Total Serviços</span>
                    <span className="text-xl font-bold font-mono underline decoration-orange-500 decoration-2">R$ {totals.servicesTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="text-left border-l border-slate-800 pl-6">
                    <span className="block text-[10px] text-yellow-400 font-mono uppercase tracking-widest font-bold">VALOR FINAL COMBINADO</span>
                    <span className="text-2xl font-black font-mono text-yellow-400 underline decoration-yellow-400 decoration-2">R$ {totals.grandTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  id="btn-process-complete-proposal"
                  disabled={loading}
                  className="w-full md:w-auto inline-flex items-center justify-center px-6 py-3.5 text-sm font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-md cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600 disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4 mr-2 text-yellow-300 fill-yellow-300" />
                  {loading ? "Processando Contrato..." : "Gerar Orçamento Técnico & Contrato Comercial"}
                </button>
              </div>

            </form>
          )}

          {/* TAB 2: PROPOSAL VIEW & AI REPORT */}
          {activeTabSub === "proposal" && selectedBudget && (
            <div className="space-y-6">
              
              <div className="flex flex-wrap justify-between items-center gap-4 pb-4 border-b border-slate-200">
                <div className="text-left">
                  <span className="text-xs font-mono text-slate-400">EXIBINDO REGISTRO: {selectedBudget.id}</span>
                  <h2 className="text-xl font-bold text-slate-900">{selectedBudget.title}</h2>
                  <p className="text-sm text-slate-500 font-medium">Cliente: {selectedBudget.clientName} | Status: {getStatusBadge(selectedBudget.status)}</p>
                </div>
                
                <div className="flex gap-2">
                  {selectedBudget.status === "rascunho" && (
                    <button
                      id="btn-budget-action-send"
                      type="button"
                      onClick={() => updateBudgetStatus(selectedBudget.id, "enviado")}
                      className="px-3 py-1.5 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-800 border border-gray-300 rounded-lg cursor-pointer"
                    >
                      Marcar como Enviado
                    </button>
                  )}
                  {selectedBudget.status !== "aprovado" && selectedBudget.status !== "faturado" && (
                    <button
                      id="btn-budget-action-approve"
                      type="button"
                      onClick={() => updateBudgetStatus(selectedBudget.id, "aprovado")}
                      className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
                    >
                      Marcar como Aprovado
                    </button>
                  )}
                  {(selectedBudget.status === "aprovado" || selectedBudget.status === "faturado") && (
                    <button
                      id="btn-budget-add-extra-services"
                      type="button"
                      onClick={() => setShowExtraForm(!showExtraForm)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        showExtraForm 
                          ? "bg-amber-50 text-amber-700 border-amber-300"
                          : "bg-amber-600 hover:bg-amber-700 text-white border-amber-600 shadow-xs"
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-yellow-300 animate-spin" />
                      {showExtraForm ? "Ocultar Formulário" : "Adicionar Serviço Extra"}
                    </button>
                  )}
                </div>
              </div>

              {/* EXTRA SERVICE ADENDO FORM */}
              {showExtraForm && (
                <form id="extra-addendo-form" onSubmit={handleAddExtraServico} className="bg-amber-50/50 border border-amber-200 p-5 rounded-xl space-y-4 shadow-xs">
                  <div className="flex justify-between items-center border-b border-amber-200 pb-2">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-4.5 h-4.5 text-amber-600 animate-pulse" />
                      <span className="font-bold text-amber-900 text-sm">Adicionar Serviços Extras Logísticos & Engenharia</span>
                    </div>
                    {generatingAdendo && (
                      <span className="text-[11px] text-amber-700 font-bold animate-pulse">
                        Gerando Termo Aditivo por IA...
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Insira as justificativas, custos logísticos e de peças complementares que surgiram na prestação do serviço. O motor de IA gerará um Termo Aditivo, mantendo o histórico visual e registrando no Livro Caixa.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="md:col-span-2">
                      <label className="block text-slate-600 font-bold mb-1">Descrição e Justificativa do Adicional</label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Demolição adicional de base em concreto não catalogada + cabeamento metálico extra"
                        value={extraDescription}
                        onChange={(e) => setExtraDescription(e.target.value)}
                        className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-bold mb-1">Horas Técnicas Complementares</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="Ex: 5"
                        value={extraHours}
                        onChange={(e) => setExtraHours(e.target.value)}
                        className="w-full rounded border border-slate-200 bg-white p-2 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-bold mb-1">Valor da Hora Complementar (R$/h)</label>
                      <input
                        type="number"
                        min="0"
                        value={extraPricePerHour}
                        onChange={(e) => setExtraPricePerHour(e.target.value)}
                        className="w-full rounded border border-slate-200 bg-white p-2 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-bold mb-1">Custo Extra de Peças / Materiais (R$)</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="Ex: 450"
                        value={extraMaterials}
                        onChange={(e) => setExtraMaterials(e.target.value)}
                        className="w-full rounded border border-slate-200 bg-white p-2 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-bold mb-1">Custo Extra de Logística / Viagem (R$)</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="Ex: 120"
                        value={extraLogistics}
                        onChange={(e) => setExtraLogistics(e.target.value)}
                        className="w-full rounded border border-slate-200 bg-white p-2 font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-amber-200">
                    <button
                      type="button"
                      onClick={() => setShowExtraForm(false)}
                      className="px-3.5 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={generatingAdendo}
                      className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-xs cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {generatingAdendo ? "Gerando Adendo..." : "Gerar e Lançar Termo Aditivo por IA"}
                    </button>
                  </div>
                </form>
              )}

              {/* SUB GRID: AI INSIGHTS SIDEBAR AND WORD DOC */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

                {/* AI CONSULTANT BLOCK (4 cols) */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl space-y-3.5 shadow-xs">
                    <div className="flex items-center gap-1.5 font-bold text-blue-900 text-sm">
                      <Sparkles className="h-4.5 w-4.5 text-blue-600 shrink-0" />
                      <span>Análise de Rentabilidade Gemini AI</span>
                    </div>

                    <div className="text-xs space-y-3 text-slate-700">
                      <div>
                        <span className="block font-bold text-blue-950 uppercase text-[9px] mb-1">Otimizações Logísticas Recomendadas:</span>
                        <ul className="list-disc pl-4 space-y-1">
                          {(selectedBudget?.aiAnalysis?.optimizations || []).map((opt: string, i: number) => (
                            <li key={i}>{opt}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="border-t border-blue-200 pt-2.5">
                        <span className="block font-bold text-blue-950 uppercase text-[9px] mb-1">Análise de Risco Operacional:</span>
                        <p className="leading-relaxed bg-white/60 p-2 rounded border border-blue-100/50">
                          {selectedBudget?.aiAnalysis?.riskAssessment || "Considerado risco baixo para zona urbana."}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 border-t border-blue-200 pt-2.5">
                        <div className="bg-white p-2 border border-blue-100/50 rounded">
                          <span className="block font-semibold text-slate-500 text-[8px] uppercase">Markup Sugerido</span>
                          <span className="text-base font-black font-mono text-blue-800">
                            +{selectedBudget?.aiAnalysis?.suggestedMarkup || 15}%
                          </span>
                        </div>
                        <div className="bg-white p-2 border border-blue-100/50 rounded flex flex-col justify-center">
                          <span className="block font-semibold text-slate-500 text-[8px] uppercase">Margem Lucro</span>
                          <span className="text-xs font-bold text-emerald-700">Excelente</span>
                        </div>
                      </div>

                      <div className="border-t border-blue-200 pt-2.5">
                        <span className="block font-bold text-blue-950 uppercase text-[9px] mb-1">Estratégias de Negociação:</span>
                        <p className="italic bg-yellow-50/50 p-2 rounded border border-yellow-100 text-[11px]">
                          {selectedBudget?.aiAnalysis?.negotiationTips || "Sempre realce a alta velocidade e relatórios técnicos assinados por engenheiros."}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Intro Email Card */}
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-2 shadow-xs">
                    <div className="flex items-center gap-1.5 font-bold text-slate-800 text-xs">
                      <Mail className="w-4 h-4 text-blue-500" />
                      <span>Boilerplate de Envio de Email</span>
                    </div>
                    <textarea
                      readOnly
                      rows={4}
                      value={selectedBudget?.aiAnalysis?.draftEmail || ""}
                      className="w-full rounded border border-slate-200 text-xs p-2 text-slate-600 font-sans focus:outline-none bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => copyToClipboard(selectedBudget?.aiAnalysis?.draftEmail || "")}
                      className="w-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 px-3 py-1.5 rounded text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5 text-blue-600" />
                      Copiar E-mail
                    </button>
                  </div>
                </div>

                {/* WORD TEMPLATE EDITOR/PREVIEW (8 cols) */}
                <div className="lg:col-span-8 space-y-4">
                  
                  {/* Visual Document & Addenda Timeline */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs">
                    <div className="flex items-center gap-1.5 font-bold text-slate-800 text-xs uppercase tracking-wider">
                      <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>Linha do Tempo de Contratos e Adendos do Cliente</span>
                    </div>
                    
                    <div className="relative border-l border-slate-200 ml-2 pl-4 space-y-4 text-xs py-1">
                      {/* Original Contract Node */}
                      <div className="relative">
                        <div className={`absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full border-2 ${
                          viewingSource === "original" ? "bg-blue-600 border-blue-200 scale-125 shadow-xs" : "bg-slate-300 border-white"
                        }`} />
                        
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                          <div>
                            <span className="font-bold text-slate-900 block sm:inline">Contrato Comercial Original</span>
                            <span className="text-[10px] text-slate-400 font-mono ml-0 sm:ml-2">({new Date(selectedBudget.createdAt).toLocaleDateString("pt-BR")})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-500 font-mono font-semibold">R$ {selectedBudget.grandTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                            <button
                              type="button"
                              onClick={() => handleSwitchTimelineSource("original", selectedBudget.generatedDocText)}
                              className={`px-2 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                                viewingSource === "original"
                                  ? "bg-blue-600 text-white shadow-xs"
                                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              Visualizar original
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Addenda Nodes if present */}
                      {(selectedBudget.adendos || []).map((ad: any, index: number) => (
                        <div key={ad.id} className="relative">
                          <div className={`absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full border-2 ${
                            viewingSource === ad.id ? "bg-amber-500 border-amber-200 scale-125 shadow-xs" : "bg-slate-300 border-white"
                          }`} />
                          
                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                            <div className="pr-2">
                              <span className="font-bold text-amber-700 block sm:inline">Termo Aditivo #{index + 1} (Serviço Extra)</span>
                              <span className="text-[10px] text-slate-400 font-mono ml-0 sm:ml-2">({new Date(ad.createdAt).toLocaleDateString("pt-BR")})</span>
                              <p className="text-[11px] text-slate-500 mt-0.5 italic">"{ad.description}"</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-amber-800 font-mono font-semibold">+ R$ {ad.totalValue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                              <button
                                type="button"
                                onClick={() => handleSwitchTimelineSource(ad.id, ad.generatedDocText)}
                                className={`px-2 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                                  viewingSource === ad.id
                                    ? "bg-amber-500 text-white shadow-xs"
                                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                                }`}
                              >
                                Visualizar aditivo
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-between items-center bg-slate-100 p-2.5 rounded-lg border border-slate-200">
                    <span className="text-xs font-mono font-semibold text-slate-600 uppercase">
                      VISUALIZANDO SEÇÃO: <strong className="text-slate-800">{viewingSource.toUpperCase()}</strong>
                    </span>
                    <div className="flex gap-1.5 flex-wrap">
                      <button
                        onClick={() => copyToClipboard(viewingText)}
                        className="p-1 px-2.5 hover:bg-white text-slate-700 rounded text-xs border border-slate-300 transition-all font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 text-blue-500" />
                        Copiar
                      </button>
                      <button
                        onClick={() => handleDownloadFile(selectedBudget.title, viewingText)}
                        className="p-1 px-2.5 hover:bg-white text-slate-700 bg-white rounded text-xs border border-slate-300 transition-all font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Baixar Word
                      </button>
                      <button
                        onClick={() => handleDownloadPDF(selectedBudget.title, viewingText)}
                        className="p-1 px-2.5 text-white bg-red-600 hover:bg-red-700 rounded text-xs transition-all font-bold inline-flex items-center gap-1 cursor-pointer shadow-xs"
                      >
                        <Download className="w-3.5 h-3.5 text-white" />
                        Baixar PDF
                      </button>
                      <button
                        onClick={handlePrint}
                        className="p-1 px-2.5 hover:bg-white text-slate-700 rounded text-xs border border-slate-300 transition-all font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Imprimir
                      </button>
                    </div>
                  </div>

                  {/* SHEET WRAPPER SIMULATING EDITABLE WORK DOCUMENT */}
                  <div className="relative">
                    <textarea
                      value={viewingText}
                      onChange={(e) => setViewingText(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded p-12 font-serif text-sm leading-relaxed text-slate-800 min-h-[480px] overflow-y-auto select-text shadow-md border-t-8 border-t-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                      rows={20}
                      placeholder="Carregando teor do documento..."
                    />
                    <div className="absolute right-4 bottom-4 bg-slate-100 text-[9px] uppercase font-bold font-mono tracking-widest text-slate-500 px-2.5 py-1 rounded border border-slate-200">
                      Editor Interativo Ativo 📝
                    </div>
                  </div>
                </div>

              </div>

            </div>
          )}

        </div>

      </div>

    </div>
  );
}
