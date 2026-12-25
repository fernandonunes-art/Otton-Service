import React, { useState } from "react";
import { ServiceOrder } from "../types";
import { Plus, CheckCircle, FileText, Camera, UploadCloud, ChevronRight, X, AlertCircle } from "lucide-react";

interface ServiceOrdersTabProps {
  orders: ServiceOrder[];
  onOrderCreated: () => void;
  onUploadSuccess: () => void;
}

export default function ServiceOrdersTab({ orders, onOrderCreated, onUploadSuccess }: ServiceOrdersTabProps) {
  const [selectedOrder, setSelectedOrder] = useState<ServiceOrder | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Form states
  const [title, setTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ServiceOrder["category"]>("manutencao");
  const [priority, setPriority] = useState<ServiceOrder["priority"]>("media");
  const [formError, setFormError] = useState("");

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!title.trim() || !clientName.trim()) {
      setFormError("Título da OS e Nome do Cliente são fundamentais.");
      return;
    }

    try {
      const res = await fetch("/api/os", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, clientName, description, category, priority }),
      });

      if (!res.ok) {
        throw new Error("Erro de servidor ao registar nova OS.");
      }

      // Clear form
      setTitle("");
      setClientName("");
      setDescription("");
      setCategory("manutencao");
      setPriority("media");
      setIsCreating(false);
      onOrderCreated();
    } catch (err: any) {
      setFormError(err.message || "Erro desconhecido.");
    }
  };

  // Convert files to base64 and upload to express API
  const handleFileUpload = async (file: File, type: "photo" | "document") => {
    if (!selectedOrder) return;
    setUploading(true);

    try {
      // Validate file size limit
      if (file.size > 15 * 1024 * 1024) {
        alert("O tamanho do arquivo excede o limite de segurança de 15MB.");
        setUploading(false);
        return;
      }

      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const base64Content = reader.result as string;

          const res = await fetch("/api/os/upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              osId: selectedOrder.id,
              fileName: file.name,
              fileData: base64Content,
              type: type,
            }),
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || "Falha no upload do arquivo.");
          }

          const data = await res.json();
          setSelectedOrder(data.os);
          onUploadSuccess();
        } catch (err: any) {
          alert("Erro ao realizar upload: " + err.message);
        } finally {
          setUploading(false);
        }
      };
      reader.onerror = () => {
        alert("Erro ao ler o arquivo selecionado.");
        setUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      alert("Erro ao realizar upload: " + err.message);
      setUploading(false);
    }
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: "photo" | "document") => {
    if (e.target.files && e.target.files[0]) {
      handleFileUpload(e.target.files[0], type);
    }
  };

  // Drag and drop events
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave" || e.type === "drop") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const isImage = file.type.startsWith("image/");
      handleFileUpload(file, isImage ? "photo" : "document");
    }
  };

  const getPriorityBadge = (p: ServiceOrder["priority"]) => {
    switch (p) {
      case "alta":
        return <span className="inline-flex items-center px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-red-100 text-red-800 border border-red-200">ALTA</span>;
      case "media":
        return <span className="inline-flex items-center px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">MÉDIA</span>;
      default:
        return <span className="inline-flex items-center px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-800 border border-blue-200">BAIXA</span>;
    }
  };

  const getStatusBadge = (s: ServiceOrder["status"]) => {
    switch (s) {
      case "em_andamento":
        return <span className="inline-flex items-center px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">EM ANDAMENTO</span>;
      case "concluida":
        return <span className="inline-flex items-center px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-green-100 text-green-800 border border-green-200">CONCLUÍDA</span>;
      case "cancelada":
        return <span className="inline-flex items-center px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">CANCELADA</span>;
      default:
        return <span className="inline-flex items-center px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-yellow-100 text-yellow-800 border border-yellow-200">ABERTA</span>;
    }
  };

  return (
    <div id="service-orders-panel" className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-sans">Ordens de Serviço (OS)</h1>
          <p className="text-slate-500 text-sm">Controle operacional de vistorias técnicas, manutenções e auditorias.</p>
        </div>
        <button
          id="btn-trigger-create-os"
          onClick={() => setIsCreating(true)}
          className="inline-flex items-center px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4 mr-2" />
          Nova Ordem de Serviço
        </button>
      </div>

      {isCreating && (
        <div id="modal-create-os" className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-slate-100 font-sans">
            <h3 className="font-bold text-slate-900 text-lg">Criar Nova Ordem de Serviço</h3>
            <button id="btn-close-os-form" onClick={() => setIsCreating(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>

          {formError && (
            <div className="bg-red-50 text-red-700 p-3 rounded-lg text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleCreateOrder} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Título do Serviço / OS</label>
                <input
                  id="os-form-title"
                  type="text"
                  required
                  placeholder="Ex: Troca de válvula reguladora de vazão"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 sm:text-sm shadow-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Nome do Cliente contratante</label>
                <input
                  id="os-form-client"
                  type="text"
                  required
                  placeholder="Ex: PetroMinas"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 sm:text-sm shadow-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Categoria</label>
                <select
                  id="os-form-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as any)}
                  className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 sm:text-sm shadow-xs"
                >
                  <option value="manutencao">Manutenção Técnica / Calibração</option>
                  <option value="instalacao">Instalação de Sistemas</option>
                  <option value="reparo">Reparo Emergencial</option>
                  <option value="consultoria">Vistoria e Consultoria</option>
                  <option value="outros">Outros Serviços</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Prioridade</label>
                <select
                  id="os-form-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 sm:text-sm shadow-xs"
                >
                  <option value="alta">Alta (Crítico para Planta)</option>
                  <option value="media">Média (Atraso aceitável)</option>
                  <option value="baixa">Baixa (Cronograma de rotina)</option>
                </select>
              </div>
            </div>

            <div className="text-left">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Escopo Detalhado / Descrição</label>
              <textarea
                id="os-form-desc"
                rows={3}
                placeholder="Descreva as tarefas e os relatórios técnicos a serem emitidos."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 sm:text-sm shadow-xs"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm font-semibold hover:bg-slate-50 cursor-pointer transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                id="btn-sub-os"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold shadow-sm hover:bg-blue-700 cursor-pointer transition-colors"
              >
                Gravar OS
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Grid List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {orders.length === 0 ? (
          <div className="col-span-full border border-dashed border-slate-300 bg-white p-12 text-center rounded-xl">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <p className="text-slate-500 font-medium">Nenhuma Ordem de Serviço cadastrada.</p>
            <p className="text-slate-400 text-xs mt-1">Clique em "Nova Ordem de Serviço" para iniciar.</p>
          </div>
        ) : (
          orders.map((os) => (
            <div
              key={os.id}
              onClick={() => setSelectedOrder(os)}
              className={`bg-white border p-5 rounded-xl cursor-pointer hover:shadow-md hover:border-blue-300 transition-all text-left flex justify-between items-center ${
                selectedOrder?.id === os.id ? "border-blue-600 ring-2 ring-blue-600/20" : "border-slate-200"
              }`}
            >
              <div className="space-y-2 max-w-[85%]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {getStatusBadge(os.status)}
                  {getPriorityBadge(os.priority)}
                  <span className="text-slate-400 text-xs font-mono">{os.id}</span>
                </div>
                <h3 className="font-bold text-slate-900 text-base truncate underline decoration-blue-500 decoration-2">{os.title}</h3>
                <p className="text-slate-500 text-sm font-medium truncate">Membro: {os.clientName}</p>
                <div className="flex gap-4 text-xs text-slate-400 font-mono">
                  <span>Anexos: {os.photos.length + os.documents.length}</span>
                  <span>Criado: {new Date(os.createdAt).toLocaleDateString("pt-BR")}</span>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400" />
            </div>
          ))
        )}
      </div>

      {/* OS Side Drawer / Details Modal */}
      {selectedOrder && (
        <div id="os-details-drawer" className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex justify-end">
          <div className="bg-white w-full max-w-lg h-full overflow-y-auto p-6 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center pb-4 border-b border-slate-100">
                <div className="space-y-1">
                  <span className="text-xs font-mono text-slate-400">{selectedOrder.id}</span>
                  <h2 className="text-xl font-bold text-slate-900">{selectedOrder.title}</h2>
                </div>
                <button id="btn-close-os-details" onClick={() => setSelectedOrder(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="mt-6 space-y-6">
                <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 p-4 rounded-lg border border-slate-100">
                  <div>
                    <span className="block text-xs text-slate-400 font-medium">Cliente</span>
                    <span className="font-semibold text-slate-800">{selectedOrder.clientName}</span>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-400 font-medium">Status</span>
                    <span>{getStatusBadge(selectedOrder.status)}</span>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-400 font-medium">Prioridade</span>
                    <span>{getPriorityBadge(selectedOrder.priority)}</span>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-400 font-medium">Categoria</span>
                    <span className="capitalize font-medium text-slate-600">{selectedOrder.category}</span>
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-slate-800 mb-1">Descrição e Escopo</h4>
                  <p className="text-sm text-slate-600 leading-relaxed font-sans bg-slate-50 p-3 rounded-lg border border-slate-100">
                    {selectedOrder.description || "Sem descrição predeterminada."}
                  </p>
                </div>

                {/* Upload Section with drag-and-drop support */}
                <div>
                  <h4 className="text-sm font-semibold text-slate-800 mb-2">Upload de Fotos e Documentos (Compliance LGPD)</h4>
                  <div
                    onDragEnter={handleDrag}
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-xl p-4 text-center transition-all ${
                      dragActive ? "border-blue-600 bg-blue-50/20" : "border-slate-200 hover:border-slate-400"
                    }`}
                  >
                    <UploadCloud className="w-8 h-8 text-blue-500 mx-auto mb-2" />
                    <p className="text-slate-600 text-xs font-semibold">Arraste fotos de fiscalização ou documentos aqui</p>
                    <p className="text-slate-400 text-[10px] mt-1">Formatos suportados: PNG, JPG, PDF, DOCX, XLSX (Max 15MB)</p>
                    
                    <div className="flex justify-center gap-3 mt-3">
                      <label className="inline-flex items-center px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors shadow-xs">
                        <Camera className="w-3.5 h-3.5 mr-1 text-blue-600" />
                        Escolher Foto
                        <input
                          id="input-photo-upload"
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => onFileChange(e, "photo")}
                        />
                      </label>
                      <label className="inline-flex items-center px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors shadow-xs">
                        <FileText className="w-3.5 h-3.5 mr-1 text-blue-600" />
                        Escolher Arquivo
                        <input
                          id="input-doc-upload"
                          type="file"
                          accept=".pdf,.docx,.xlsx,.xls,.doc,.txt"
                          className="hidden"
                          onChange={(e) => onFileChange(e, "document")}
                        />
                      </label>
                    </div>
                  </div>
                  {uploading && (
                    <div className="mt-2 text-center text-xs text-blue-600 font-semibold font-mono animate-pulse">
                      Processando e salvando arquivo no servidor...
                    </div>
                  )}
                </div>

                {/* Image gallery */}
                {selectedOrder.photos.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-800 mb-2">Fotos de Campo ({selectedOrder.photos.length})</h4>
                    <div className="grid grid-cols-3 gap-2">
                      {selectedOrder.photos.map((p, idx) => (
                        <div key={idx} className="group relative border border-slate-200 rounded-lg overflow-hidden bg-slate-100 aspect-video shadow-xs">
                          <img src={p.url} alt={p.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-1 text-center">
                            <a href={p.url} target="_blank" rel="noreferrer" className="text-white text-[10px] font-bold underline">
                              Ver Grande
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Supportive Document List */}
                {selectedOrder.documents.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-800 mb-2">Documentos de Suporte ({selectedOrder.documents.length})</h4>
                    <div className="space-y-1.5">
                      {selectedOrder.documents.map((d, idx) => (
                        <div key={idx} className="flex items-center justify-between border border-slate-200 p-2.5 rounded-lg bg-slate-50 text-xs shadow-xs">
                          <div className="flex items-center gap-2 max-w-[80%]">
                            <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                            <span className="font-semibold text-slate-700 truncate">{d.name}</span>
                          </div>
                          <div className="flex items-center gap-3 font-mono text-[10px] text-slate-400">
                            <span>{d.size}</span>
                            <a href={d.url} download={d.name} className="text-blue-600 hover:text-blue-800 font-bold underline">
                              Baixar
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-6 border-t border-slate-200 flex justify-end">
              <button
                id="btn-close-drawer-bottom"
                onClick={() => setSelectedOrder(null)}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg text-sm font-bold shadow-md cursor-pointer transition-colors"
              >
                Concluir Visualização
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
