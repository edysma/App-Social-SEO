"use client"

import { useEffect, useState, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import { supabase } from "@/lib/supabaseClient"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Send, Sparkles, Target, Calendar as CalendarIcon, CheckCircle2, Bot, User, Loader2 } from "lucide-react"

// Definizione della struttura dati del "Blueprint" (Il Piano)
type Blueprint = {
  objective: string
  target: string
  period: { start: string; end: string }
  channels: {
    instagram: { active: boolean; count: number; formats: string[] }
    facebook: { active: boolean; count: number; formats: string[] }
    linkedin: { active: boolean; count: number; formats: string[] }
    tiktok: { active: boolean; count: number; formats: string[] }
  }
  media_source: string 
  is_complete: boolean
}

const initialBlueprint: Blueprint = {
  objective: "",
  target: "",
  period: { start: "", end: "" },
  channels: {
    instagram: { active: false, count: 0, formats: [] },
    facebook: { active: false, count: 0, formats: [] },
    linkedin: { active: false, count: 0, formats: [] },
    tiktok: { active: false, count: 0, formats: [] }
  },
  media_source: "",
  is_complete: false
}

type Message = {
  role: 'user' | 'model'
  content: string
}

export default function NewPEDWizard() {
  const params = useParams()
  const router = useRouter()
  const [clientName, setClientName] = useState("")
  
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [blueprint, setBlueprint] = useState<Blueprint>(initialBlueprint)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [generatingPosts, setGeneratingPosts] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    async function init() {
      const { data } = await supabase.from('clients').select('name').eq('id', params.id).single()
      if (data) setClientName(data.name)
      
      setMessages([
        { role: 'model', content: `Ciao! Sono il tuo Strategist per ${data?.name || 'questo cliente'}. Qual è l'obiettivo principale per il prossimo PED?` }
      ])
    }
    init()
  }, [params.id])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  // --- FUNZIONE HANDLER CHAT ---
  async function handleSend() {
    if (!input.trim()) return

    console.log("1. Inizio invio messaggio:", input); 

    const userMsg: Message = { role: 'user', content: input }
    
    setMessages(prev => [...prev, userMsg])
    setInput("") 
    setLoading(true)

    try {
      const response = await fetch("/api/strategist-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: params.id,
          messages: [...messages, userMsg],
          currentBlueprint: blueprint
        }),
      })

      const textResponse = await response.text();
      
      let data;
      try {
          data = JSON.parse(textResponse);
      } catch (e) {
          throw new Error(`Risposta non valida dal server.`);
      }

      if (!response.ok || data.error) {
          throw new Error(data.error || `Errore server: ${response.status}`);
      }

      if (data.reply) {
        setMessages(prev => [...prev, { role: 'model', content: data.reply }])
      }

      // MERGE INTELLIGENTE PER EVITARE PERDITA DI DATI (FIX ARRAY FORMATS)
      if (data.blueprint_update) {
        setBlueprint(prev => {
            const updatedChannels = { ...prev.channels }
            
            if (data.blueprint_update.channels) {
                Object.keys(data.blueprint_update.channels).forEach((key) => {
                    const k = key as keyof typeof updatedChannels;
                    if (updatedChannels[k]) {
                        updatedChannels[k] = {
                            ...updatedChannels[k], 
                            ...data.blueprint_update.channels[key] 
                        }
                    }
                })
            }

            const { channels, ...otherUpdates } = data.blueprint_update;

            return {
                ...prev,
                ...otherUpdates,
                channels: updatedChannels
            }
        })
      }

      if (data.is_complete) {
        setBlueprint(prev => ({ ...prev, is_complete: true }))
      }

    } catch (e: any) {
      console.error("❌ ERRORE FRONTEND:", e);
      setMessages(prev => [...prev, { 
          role: 'model', 
          content: `⚠️ Errore di comunicazione: ${e.message}` 
      }]);
    } finally {
      setLoading(false)
    }
  }

  // --- HELPER FUNZIONE SAFEDATE (QUELLE CHE MANCAVA) ---
  function safeDate(dateStr: string | undefined, defaultDate: Date = new Date()): string {
      if (!dateStr) return defaultDate.toISOString();
      const d = new Date(dateStr);
      if (!isNaN(d.getTime())) return d.toISOString();
      return defaultDate.toISOString();
  }

  // --- FUNZIONE FINALE ---
  async function handleFinalize() {
    setSaving(true)
    try {
        const activeChannels = Object.entries(blueprint.channels)
            .filter(([_, data]) => data.active)
            .map(([key]) => key)
        
        const totalPosts = Object.values(blueprint.channels).reduce((acc, curr) => acc + curr.count, 0)

        // Usiamo la funzione safeDate ora definita correttamente
        const startDateSafe = safeDate(blueprint.period.start, new Date());
        const defaultEnd = new Date(new Date(startDateSafe).getTime() + 30*24*60*60*1000);
        const endDateSafe = safeDate(blueprint.period.end, defaultEnd);

        const { data: newPed, error } = await supabase
            .from('peds')
            .insert([{
                client_id: params.id,
                title: `PED Strategico ${new Date().toLocaleDateString()}`,
                start_date: startDateSafe,
                end_date: endDateSafe,
                objectives: [blueprint.objective],
                channels: activeChannels,
                posts_count: totalPosts || 5,
                status: 'draft'
            }])
            .select()
            .single()

        if (error) throw error

        setGeneratingPosts(true) 
        
        // Passiamo channelBreakdown per la generazione precisa
        const genResponse = await fetch("/api/generate-ped", {
            method: "POST",
            body: JSON.stringify({ 
                pedId: newPed.id,
                channelBreakdown: blueprint.channels 
            }),
        })
        
        const genData = await genResponse.json()
        
        if (!genData.success) {
            alert("PED creato, ma errore nella generazione automatica post: " + genData.error)
        }

        router.push(`/ped/${newPed.id}`)

    } catch (e: any) {
        alert("Errore creazione PED: " + e.message)
        setSaving(false)
        setGeneratingPosts(false)
    }
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      
      {/* COLONNA SINISTRA: CHAT */}
      <div className="w-[60%] flex flex-col border-r border-slate-200 bg-white">
        <header className="p-4 border-b flex items-center gap-3 bg-white z-10">
            <Button variant="ghost" size="sm" onClick={() => router.back()}><ArrowLeft className="h-4 w-4" /></Button>
            <div>
                <h1 className="font-bold text-lg flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-violet-600" /> AI Strategist
                </h1>
                <p className="text-xs text-slate-500">Brainstorming per {clientName}</p>
            </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 space-y-6" ref={scrollRef}>
            {messages.map((m, i) => (
                <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${m.role === 'user' ? 'bg-slate-200' : 'bg-violet-100 text-violet-600'}`}>
                        {m.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                    </div>
                    <div className={`p-4 rounded-2xl max-w-[80%] text-sm leading-relaxed ${m.role === 'user' ? 'bg-slate-100 text-slate-800 rounded-tr-none' : 'bg-violet-50 text-violet-900 rounded-tl-none border border-violet-100'}`}>
                        {m.content}
                    </div>
                </div>
            ))}
            {loading && (
                <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center"><Bot className="h-4 w-4 animate-pulse" /></div>
                    <div className="text-xs text-slate-400 flex items-center">Sta scrivendo...</div>
                </div>
            )}
        </div>

        <div className="p-4 border-t bg-white">
            <div className="flex gap-2">
                <Input 
                    placeholder="Scrivi qui..." 
                    value={input} 
                    onChange={e => setInput(e.target.value)} 
                    className="flex-1" 
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            if (!loading) handleSend();
                        }
                    }}
                    autoFocus 
                />
                <Button 
                    onClick={handleSend} 
                    disabled={loading || !input.trim()} 
                    className="bg-violet-600 hover:bg-violet-700"
                >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
            </div>
        </div>
      </div>

      {/* COLONNA DESTRA: BLUEPRINT */}
      <div className="w-[40%] bg-slate-50 p-6 overflow-y-auto border-l border-slate-200">
        <div className="sticky top-0 z-10 pb-4 bg-slate-50">
            <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-2">Piano in costruzione</h2>
            {blueprint.is_complete && (
                <div className="bg-green-100 border border-green-200 text-green-800 p-3 rounded-lg flex items-center justify-between mb-4 animate-in zoom-in">
                    <span className="text-sm font-medium flex gap-2"><CheckCircle2 className="h-4 w-4" /> Strategia Completa</span>
                    <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white" onClick={handleFinalize} disabled={saving}>
                        {generatingPosts ? (
                            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Genero Post...</>
                        ) : saving ? (
                            "Salvataggio..."
                        ) : (
                            "Genera PED & Post"
                        )}
                    </Button>
                </div>
            )}
        </div>

        <div className="space-y-4">
            <Card className="shadow-sm">
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-slate-500 flex items-center gap-2"><Target className="h-4 w-4" /> Obiettivo & Target</CardTitle></CardHeader>
                <CardContent>
                    {blueprint.objective ? <p className="font-semibold text-lg">{blueprint.objective}</p> : <span className="text-slate-300 italic">In attesa...</span>}
                    {blueprint.target && <Badge variant="secondary" className="mt-2">{blueprint.target}</Badge>}
                </CardContent>
            </Card>

            <Card className="shadow-sm">
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-slate-500 flex items-center gap-2"><CalendarIcon className="h-4 w-4" /> Periodo</CardTitle></CardHeader>
                <CardContent>
                    {blueprint.period.start ? (
                        <div className="font-medium">{blueprint.period.start} &rarr; {blueprint.period.end}</div>
                    ) : <span className="text-slate-300 italic">Da definire...</span>}
                </CardContent>
            </Card>

            <Card className="shadow-sm">
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-slate-500">Mix Canali</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                    {Object.entries(blueprint.channels).map(([name, data]) => (
                        <div key={name} className={`flex items-center justify-between p-2 rounded ${data.active ? 'bg-slate-100' : 'opacity-50'}`}>
                            <div className="flex items-center gap-2">
                                <span className="capitalize font-medium">{name}</span>
                                {data.active && <Badge className="bg-slate-900 h-5 text-[10px]">{data.count} Post</Badge>}
                            </div>
                            <div className="text-xs text-slate-500">
                                {/* SAFE RENDER */}
                                {data.formats?.join(", ") || "Generico"}
                            </div>
                        </div>
                    ))}
                </CardContent>
            </Card>
        </div>
      </div>

    </div>
  )
}