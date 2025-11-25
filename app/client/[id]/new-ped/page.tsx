"use client"

import { useEffect, useState, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import { supabase } from "../../../../lib/supabaseClient"
import { Button } from "../../../../components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../../../../components/ui/card"
import { Input } from "../../../../components/ui/input"
import { Badge } from "../../../../components/ui/badge"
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
  const [generatingPosts, setGeneratingPosts] = useState(false) // Nuovo stato per feedback visuale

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

  async function handleSend() {
    if (!input.trim()) return

    const userMsg = { role: 'user' as const, content: input }
    setMessages(prev => [...prev, userMsg])
    setInput("")
    setLoading(true)

    try {
      const response = await fetch("/api/strategist-chat", {
        method: "POST",
        body: JSON.stringify({
          clientId: params.id,
          messages: [...messages, userMsg],
          currentBlueprint: blueprint
        }),
      })

      const data = await response.json()

      if (data.reply) {
        setMessages(prev => [...prev, { role: 'model', content: data.reply }])
      }

      if (data.blueprint_update) {
        setBlueprint(prev => ({
          ...prev,
          ...data.blueprint_update,
          channels: {
            ...prev.channels,
            ...(data.blueprint_update.channels || {})
          }
        }))
      }

      if (data.is_complete) {
        setBlueprint(prev => ({ ...prev, is_complete: true }))
      }

    } catch (e) {
      alert("Errore di connessione con il cervello AI")
    }
    setLoading(false)
  }

  // --- FUNZIONE FINALE: CREA PED + GENERA POST ---
  async function handleFinalize() {
    setSaving(true)
    try {
        // 1. Calcolo dati per il DB
        const activeChannels = Object.entries(blueprint.channels)
            .filter(([_, data]) => data.active)
            .map(([key]) => key)
        
        const totalPosts = Object.values(blueprint.channels).reduce((acc, curr) => acc + curr.count, 0)

        // 2. Creo il contenitore PED
        const { data: newPed, error } = await supabase
            .from('peds')
            .insert([{
                client_id: params.id,
                title: `PED Strategico ${new Date().toLocaleDateString()}`,
                start_date: blueprint.period.start || new Date().toISOString(),
                end_date: blueprint.period.end || new Date(Date.now() + 30*24*60*60*1000).toISOString(),
                objectives: [blueprint.objective],
                channels: activeChannels,
                posts_count: totalPosts || 5,
                status: 'draft'
            }])
            .select()
            .single()

        if (error) throw error

        // 3. AUTO-START: Chiamo subito l'AI per generare i post
        setGeneratingPosts(true) // Aggiorno UI per dire "Sto generando i post..."
        
        const genResponse = await fetch("/api/generate-ped", {
            method: "POST",
            body: JSON.stringify({ pedId: newPed.id }),
        })
        
        const genData = await genResponse.json()
        
        if (!genData.success) {
            // Se l'AI fallisce, avvisiamo ma portiamo comunque all'editor vuoto
            alert("PED creato, ma errore nella generazione automatica post: " + genData.error)
        }

        // 4. Porto l'utente all'editor (che ora sarà pieno di post!)
        router.push(`/ped/${newPed.id}`)

    } catch (e: any) {
        alert("Errore creazione PED: " + e.message)
        setSaving(false)
        setGeneratingPosts(false)
    }
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      
      {/* CHAT */}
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
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); handleSend(); }}>
                <Input placeholder="Scrivi qui..." value={input} onChange={e => setInput(e.target.value)} className="flex-1" autoFocus />
                <Button type="submit" disabled={loading || !input.trim()} className="bg-violet-600 hover:bg-violet-700"><Send className="h-4 w-4" /></Button>
            </form>
        </div>
      </div>

      {/* BLUEPRINT */}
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
                                {data.formats.join(", ")}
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