"use client"

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabaseClient"
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Loader2, Save, Server, CircuitBoard, ArrowLeft, Play, Terminal, RotateCcw, Key, Eye, EyeOff, CheckCircle2 } from "lucide-react"
import { useRouter } from "next/navigation"

export default function AISettingsPage() {
  // Dati Generali
  const [routes, setRoutes] = useState<any[]>([])
  const [models, setModels] = useState<any[]>([])
  const [providers, setProviders] = useState<any[]>([])
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  
  // Stati Playground
  const [testTask, setTestTask] = useState("STRATEGIST")
  const [testInput, setTestInput] = useState("")
  const [testOutput, setTestOutput] = useState("")
  const [testing, setTesting] = useState(false)

  // Stati Gestione Chiavi (Visibilità)
  const [showKeys, setShowKeys] = useState<{[key: string]: boolean}>({})

  const router = useRouter()

  useEffect(() => { fetchSettings() }, [])

  async function fetchSettings() {
    setLoading(true)
    
    // 1. Carica Providers
    const { data: providersData } = await supabase.from('ai_providers').select('*').order('id')
    setProviders(providersData || [])

    // 2. Carica Modelli
    const { data: modelsData } = await supabase.from('ai_models').select('*').eq('is_active', true)
    setModels(modelsData || [])

    // 3. Carica Routing
    const { data: routingData } = await supabase.from('ai_routing').select('*').order('task_name')
    setRoutes(routingData || [])
    
    setLoading(false)
  }

  // --- HANDLERS ROUTING ---
  const handleUpdateRoute = (task: string, field: string, value: any) => {
      setRoutes(prev => prev.map(r => r.task_name === task ? { ...r, [field]: value } : r))
  }

  const saveRoutes = async () => {
      setSaving(true)
      for (const route of routes) {
          await supabase.from('ai_routing').update({
              primary_model_id: route.primary_model_id,
              fallback_model_id: route.fallback_model_id === "none" ? null : route.fallback_model_id,
              temperature: parseFloat(route.temperature),
              system_prompt_template: route.system_prompt_template
          }).eq('task_name', route.task_name)
      }
      setSaving(false)
      alert("Routing aggiornato!")
  }

  // --- HANDLERS PROVIDERS ---
  const handleUpdateProvider = (id: string, field: string, value: any) => {
      setProviders(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p))
  }

  const toggleKeyVisibility = (id: string) => {
      setShowKeys(prev => ({ ...prev, [id]: !prev[id] }))
  }

  const saveProviders = async () => {
      setSaving(true)
      for (const provider of providers) {
          // Nota: In produzione, criptare la chiave prima di salvarla o usare env vars lato server
          await supabase.from('ai_providers').update({
              api_key_encrypted: provider.api_key_encrypted,
              is_active: provider.is_active
          }).eq('id', provider.id)
      }
      setSaving(false)
      alert("Credenziali aggiornate!")
  }

  // --- LOGICA PLAYGROUND ---
  const runTest = async () => {
      if(!testInput) return;
      setTesting(true);
      setTestOutput("");
      try {
          const res = await fetch("/api/admin/test-ai", {
              method: "POST",
              body: JSON.stringify({ task: testTask, message: testInput })
          });
          const data = await res.json();
          setTestOutput(data.success ? data.reply : `Errore: ${data.error}`);
      } catch (e) { setTestOutput("Errore di connessione"); }
      setTesting(false);
  }

  if (loading) return <div className="h-screen flex items-center justify-center"><Loader2 className="animate-spin text-slate-400"/></div>

  return (
    <div className="p-8 max-w-6xl mx-auto bg-slate-50 min-h-screen">
      <header className="mb-8 flex justify-between items-center">
          <div>
            <div className="flex items-center gap-2 mb-2">
                <Button variant="ghost" size="sm" onClick={() => router.push("/")}><ArrowLeft className="h-4 w-4"/></Button>
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Super Admin</span>
            </div>
            <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
                <CircuitBoard className="h-8 w-8 text-violet-600"/> AI Gateway
            </h1>
            <p className="text-slate-500 mt-1">Configurazione centralizzata dell'intelligenza artificiale.</p>
          </div>
          <Button variant="outline" onClick={fetchSettings}><RotateCcw className="mr-2 h-4 w-4"/> Ricarica Dati</Button>
      </header>

      <Tabs defaultValue="routing" className="space-y-6">
        <TabsList className="bg-white p-1 border">
            <TabsTrigger value="routing" className="px-6">Routing (Cervello)</TabsTrigger>
            <TabsTrigger value="providers" className="px-6">Provider & API Keys</TabsTrigger>
            <TabsTrigger value="playground" className="px-6">Simulatore</TabsTrigger>
        </TabsList>

        {/* TAB 1: ROUTING & PROMPTS */}
        <TabsContent value="routing" className="space-y-6">
            <div className="flex justify-end mb-4">
                <Button onClick={saveRoutes} disabled={saving} className="bg-violet-600 text-white">
                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Save className="mr-2 h-4 w-4"/>} 
                    Salva Routing
                </Button>
            </div>
            {routes.map((route) => (
              <Card key={route.task_name} className="border-l-4 border-l-violet-500 shadow-sm">
                  <CardHeader className="pb-3 bg-slate-50/50 border-b">
                      <div className="flex justify-between items-center">
                        <div>
                            <CardTitle className="text-lg font-bold tracking-wide">{route.task_name}</CardTitle>
                            <CardDescription className="mt-1">Logica per {route.task_name.toLowerCase()}.</CardDescription>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-slate-500">Temp:</span>
                            <Input 
                                type="number" 
                                className="w-16 h-7 text-xs bg-white" 
                                value={route.temperature} 
                                step="0.1" min="0" max="2"
                                onChange={(e) => handleUpdateRoute(route.task_name, 'temperature', e.target.value)}
                            />
                        </div>
                      </div>
                  </CardHeader>
                  <CardContent className="pt-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
                      {/* Colonna Sinistra: Modelli */}
                      <div className="space-y-4">
                          <div className="space-y-2">
                              <label className="text-xs font-bold text-green-700 uppercase flex items-center gap-2">
                                  <Server className="h-3 w-3"/> Modello Primario
                              </label>
                              <Select value={route.primary_model_id} onValueChange={(v) => handleUpdateRoute(route.task_name, 'primary_model_id', v)}>
                                  <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                      {models.map(m => <SelectItem key={m.id} value={m.id}><span className="font-medium">{m.name}</span> <span className="text-slate-400 text-xs ml-2">({m.provider_id})</span></SelectItem>)}
                                  </SelectContent>
                              </Select>
                          </div>

                          <div className="space-y-2">
                              <label className="text-xs font-bold text-amber-600 uppercase flex items-center gap-2">
                                  <Server className="h-3 w-3"/> Fallback
                              </label>
                              <Select value={route.fallback_model_id || "none"} onValueChange={(v) => handleUpdateRoute(route.task_name, 'fallback_model_id', v)}>
                                  <SelectTrigger className="bg-white"><SelectValue placeholder="Nessun fallback" /></SelectTrigger>
                                  <SelectContent>
                                      <SelectItem value="none" className="text-slate-400 italic">-- Nessun Fallback --</SelectItem>
                                      {models.map(m => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
                                  </SelectContent>
                              </Select>
                          </div>
                      </div>

                      {/* Colonna Destra: Prompt Override */}
                      <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                              <Terminal className="h-3 w-3"/> System Prompt Override
                          </label>
                          <Textarea 
                            className="text-xs font-mono bg-slate-900 text-green-400 h-[120px] resize-none" 
                            placeholder="// Lascia vuoto per usare il default."
                            value={route.system_prompt_template || ""}
                            onChange={(e) => handleUpdateRoute(route.task_name, 'system_prompt_template', e.target.value)}
                          />
                      </div>
                  </CardContent>
              </Card>
            ))}
        </TabsContent>

        {/* TAB 2: PROVIDERS (LE CHIAVI API) */}
        <TabsContent value="providers" className="space-y-6">
            <div className="flex justify-end mb-4">
                <Button onClick={saveProviders} disabled={saving} className="bg-blue-600 text-white">
                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Save className="mr-2 h-4 w-4"/>} 
                    Salva Credenziali
                </Button>
            </div>
            <div className="grid gap-4">
                {providers.map((provider) => (
                    <Card key={provider.id} className={`transition-all ${provider.is_active ? 'border-blue-200 bg-blue-50/30' : 'opacity-60 bg-slate-50'}`}>
                        <CardContent className="flex items-center gap-6 p-6">
                            <div className="h-12 w-12 rounded-full bg-white flex items-center justify-center shadow-sm border border-slate-100 text-2xl">
                                {provider.id === 'google' ? '🇬' : provider.id === 'openai' ? 'O' : 'A'}
                            </div>
                            
                            <div className="flex-1 grid gap-1">
                                <div className="flex items-center justify-between">
                                    <h3 className="font-bold text-lg capitalize">{provider.name}</h3>
                                    <div className="flex items-center gap-2">
                                        <label className="text-xs font-medium text-slate-500">Stato:</label>
                                        <Select 
                                            value={provider.is_active ? 'active' : 'inactive'} 
                                            onValueChange={(v) => handleUpdateProvider(provider.id, 'is_active', v === 'active')}
                                        >
                                            <SelectTrigger className="h-7 w-[100px] text-xs bg-white">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="active"><span className="flex items-center text-green-600"><CheckCircle2 className="w-3 h-3 mr-1"/> Attivo</span></SelectItem>
                                                <SelectItem value="inactive"><span className="text-slate-400">Inattivo</span></SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                                
                                <div className="flex items-center gap-2 mt-2">
                                    <Key className="h-4 w-4 text-slate-400"/>
                                    <div className="relative flex-1">
                                        <Input 
                                            type={showKeys[provider.id] ? "text" : "password"}
                                            value={provider.api_key_encrypted || ""}
                                            onChange={(e) => handleUpdateProvider(provider.id, 'api_key_encrypted', e.target.value)}
                                            className="pr-10 bg-white font-mono text-xs"
                                            placeholder={`Incolla qui la tua API Key per ${provider.name}`}
                                        />
                                        <button 
                                            onClick={() => toggleKeyVisibility(provider.id)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                        >
                                            {showKeys[provider.id] ? <EyeOff className="h-4 w-4"/> : <Eye className="h-4 w-4"/>}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </TabsContent>

        {/* TAB 3: PLAYGROUND */}
        <TabsContent value="playground">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[600px]">
                <Card className="col-span-1 h-full flex flex-col">
                    <CardHeader>
                        <CardTitle>Simulatore</CardTitle>
                        <CardDescription>Testa la configurazione attuale.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 flex-1">
                        <div className="space-y-2">
                            <label className="text-xs font-bold">Task da testare</label>
                            <Select value={testTask} onValueChange={setTestTask}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {routes.map(r => <SelectItem key={r.task_name} value={r.task_name}>{r.task_name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold">Input Utente</label>
                            <Textarea 
                                value={testInput} 
                                onChange={e => setTestInput(e.target.value)} 
                                className="h-32" 
                                placeholder="Es. Scrivi un post su LinkedIn..."
                            />
                        </div>
                    </CardContent>
                    <CardFooter>
                        <Button onClick={runTest} disabled={testing || !testInput} className="w-full bg-green-600 hover:bg-green-700 text-white">
                            {testing ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Play className="mr-2 h-4 w-4"/>}
                            Esegui Test
                        </Button>
                    </CardFooter>
                </Card>

                <Card className="col-span-2 h-full flex flex-col bg-slate-900 text-white border-slate-800">
                    <CardHeader className="border-b border-slate-800 pb-3">
                        <CardTitle className="text-sm font-mono text-green-400">Output Console</CardTitle>
                    </CardHeader>
                    <CardContent className="flex-1 p-4 font-mono text-sm overflow-auto">
                        {testing ? (
                            <div className="flex items-center gap-2 text-slate-400">
                                <span className="animate-pulse">Processing request...</span>
                            </div>
                        ) : (
                            <pre className="whitespace-pre-wrap text-slate-300">
                                {testOutput || "// L'output dell'AI apparirà qui..."}
                            </pre>
                        )}
                    </CardContent>
                </Card>
            </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}