"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { supabase } from "../../../lib/supabaseClient" // Nota i 3 saltelli indietro
import { Button } from "../../../components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../../components/ui/tabs"
import { ArrowLeft, LayoutDashboard, Palette, FileText, BarChart3, Settings } from "lucide-react"
import { BrandKitTab } from "../../../components/BrandKitTab"
import { PEDTab } from "../../../components/PEDTab"

export default function ClientDashboard() {
  const params = useParams()
  const router = useRouter()
  const [client, setClient] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  // Scarichiamo i dati del singolo cliente
  useEffect(() => {
    async function fetchClient() {
      if (!params.id) return

      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .eq('id', params.id)
        .single() // Ne vogliamo solo uno

      if (error) {
        console.error("Errore:", error)
        alert("Cliente non trovato")
        router.push("/") // Torna alla home se c'è errore
      } else {
        setClient(data)
      }
      setLoading(false)
    }

    fetchClient()
  }, [params.id, router])

  if (loading) return <div className="p-8">Caricamento cliente...</div>
  if (!client) return <div className="p-8">Cliente non trovato.</div>

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      
      {/* HEADER CLIENTE */}
      <header className="bg-white border-b border-slate-200 px-8 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => router.push("/")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Torna all'Hub
          </Button>
          <div className="h-8 w-1 bg-slate-200" /> {/* Divisore */}
          <div className="flex items-center gap-3">
             <div className="h-10 w-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-lg shadow-sm">
                {client.name.substring(0, 1).toUpperCase()}
             </div>
             <div>
                <h1 className="text-xl font-bold leading-none">{client.name}</h1>
                <a href={client.website} target="_blank" className="text-xs text-blue-600 hover:underline">
                  {client.website || "Aggiungi sito web"}
                </a>
             </div>
          </div>
        </div>
        
        <div className="flex gap-2">
            <div className="bg-blue-50 text-blue-700 px-3 py-1 rounded-full text-xs font-medium border border-blue-100">
                Crediti: {client.current_credit_usage} / {client.monthly_credit_limit}
            </div>
            <Button variant="outline" size="icon">
                <Settings className="h-4 w-4" />
            </Button>
        </div>
      </header>

      {/* CONTENUTO PRINCIPALE CON TABS */}
      <main className="p-8 max-w-7xl mx-auto">
        
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-8">
            <TabsTrigger value="overview" className="gap-2">
                <LayoutDashboard className="h-4 w-4" /> Panoramica
            </TabsTrigger>
            <TabsTrigger value="brand" className="gap-2">
                <Palette className="h-4 w-4" /> Brand Kit
            </TabsTrigger>
            <TabsTrigger value="ped" className="gap-2">
                <FileText className="h-4 w-4" /> Social PED
            </TabsTrigger>
            <TabsTrigger value="seo" className="gap-2">
                <BarChart3 className="h-4 w-4" /> Modulo SEO
            </TabsTrigger>
          </TabsList>

          {/* CONTENUTO DELLE SCHEDE */}
          
          <TabsContent value="overview">
            <div className="p-4 border rounded-lg bg-white shadow-sm h-64 flex items-center justify-center text-slate-400">
                Qui metteremo i grafici riassuntivi del cliente.
            </div>
          </TabsContent>

          <TabsContent value="brand">
             {/* Passiamo l'ID del cliente al componente così sa dove salvare */}
             <BrandKitTab clientId={client.id} />
          </TabsContent>

          <TabsContent value="ped">
            <PEDTab clientId={client.id} />
          </TabsContent>

          <TabsContent value="seo">
            <div className="p-4 border rounded-lg bg-white shadow-sm h-64 flex items-center justify-center text-slate-400">
                Qui ci saranno i dati di SEOZoom e l'Editor Articoli.
            </div>
          </TabsContent>

        </Tabs>
      </main>
    </div>
  )
}