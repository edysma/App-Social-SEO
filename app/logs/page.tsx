"use client"

import { useState, useEffect } from "react"
import { supabase } from "@/lib/supabaseClient"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Lock, FileText, User, Bot, ArrowLeft, Search } from "lucide-react"
import { useRouter } from "next/navigation"

export default function LogsPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [password, setPassword] = useState("")
  const [peds, setPeds] = useState<any[]>([])
  const [selectedPed, setSelectedPed] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault()
    if (password === "bnm269JKL@$$") {
      setIsAuthenticated(true)
      fetchLogs()
    } else {
      alert("Password errata")
    }
  }

  async function fetchLogs() {
    setLoading(true)
    const { data, error } = await supabase
      .from('peds')
      .select('*, clients(name)')
      .order('created_at', { ascending: false })
    
    if (!error) setPeds(data || [])
    setLoading(false)
  }

  if (!isAuthenticated) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50">
        <Card className="w-[350px]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Lock className="h-5 w-5"/> Area Riservata</CardTitle>
            <CardDescription>Inserisci la password per accedere ai log di debug.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <Input 
                type="password" 
                placeholder="Password" 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
              />
              <Button type="submit" className="w-full bg-slate-900 text-white">Accedi</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar Lista PED */}
      <div className="w-1/3 border-r bg-white flex flex-col">
        <div className="p-4 border-b flex items-center justify-between shrink-0">
            <h2 className="font-bold text-lg flex items-center gap-2"><FileText className="h-5 w-5"/> Debug Logs</h2>
            <Button variant="ghost" size="sm" onClick={() => router.push("/")}><ArrowLeft className="h-4 w-4"/></Button>
        </div>
        
        {/* FIX SCROLL SIDEBAR: Wrapper overflow-hidden */}
        <div className="flex-1 overflow-hidden">
            <ScrollArea className="h-full">
                <div className="p-2 space-y-2">
                    {peds.map(ped => (
                        <div 
                            key={ped.id} 
                            onClick={() => setSelectedPed(ped)}
                            className={`p-3 rounded-lg border cursor-pointer transition-all ${selectedPed?.id === ped.id ? 'bg-blue-50 border-blue-200 ring-1 ring-blue-300' : 'hover:bg-slate-50 border-slate-100'}`}
                        >
                            <div className="font-bold text-sm text-slate-800">{ped.clients?.name || "Cliente Sconosciuto"}</div>
                            <div className="text-xs text-slate-500 truncate">{ped.title}</div>
                            <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
                                <span>{new Date(ped.created_at).toLocaleString()}</span>
                                <span>{ped.chat_transcript ? ped.chat_transcript.length : 0} msg</span>
                            </div>
                        </div>
                    ))}
                </div>
            </ScrollArea>
        </div>
      </div>

      {/* Viewer Chat */}
      <div className="w-2/3 flex flex-col bg-slate-50">
          {selectedPed ? (
              <>
                <div className="p-4 border-b bg-white shadow-sm shrink-0">
                    <h3 className="font-bold">Trascrizione Chat: {selectedPed.clients?.name}</h3>
                    <p className="text-xs text-slate-500">ID: {selectedPed.id}</p>
                </div>
                
                {/* FIX SCROLL MAIN CONTENT: Wrapper overflow-hidden */}
                <div className="flex-1 overflow-hidden">
                    <ScrollArea className="h-full p-6">
                        <div className="space-y-4 max-w-3xl mx-auto pb-10">
                            {selectedPed.chat_transcript && Array.isArray(selectedPed.chat_transcript) ? (
                                selectedPed.chat_transcript.map((msg: any, i: number) => (
                                    <div key={i} className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-slate-200' : 'bg-violet-100 text-violet-600'}`}>
                                            {msg.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                                        </div>
                                        <div className={`p-4 rounded-xl text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${msg.role === 'user' ? 'bg-white border' : 'bg-white border border-violet-100'}`}>
                                            <div className="text-[10px] font-bold text-slate-400 mb-1 uppercase">{msg.role}</div>
                                            {msg.content}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="text-center text-slate-400 mt-20">Nessuna trascrizione disponibile per questo PED.</div>
                            )}
                        </div>
                    </ScrollArea>
                </div>
              </>
          ) : (
              <div className="flex-1 flex items-center justify-center text-slate-400 flex-col gap-2">
                  <Search className="h-10 w-10 opacity-20"/>
                  <p>Seleziona un PED per vedere la chat.</p>
              </div>
          )}
      </div>
    </div>
  )
}