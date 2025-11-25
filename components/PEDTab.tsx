"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { supabase } from "../lib/supabaseClient"
import { Button } from "./ui/button"
import { Card, CardContent } from "./ui/card"
import { Badge } from "./ui/badge"
import { CalendarDays, Loader2, ArrowRight, Instagram, Facebook, Linkedin, Video, Sparkles } from "lucide-react"

interface PEDTabProps {
  clientId: string
}

export function PEDTab({ clientId }: PEDTabProps) {
  const [peds, setPeds] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  // Scarica i PED esistenti
  async function fetchPeds() {
    setLoading(true)
    const { data, error } = await supabase
      .from('peds')
      .select('*')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false })

    if (!error) {
      setPeds(data || [])
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchPeds()
  }, [clientId])

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'approved': return "bg-green-500 hover:bg-green-600"
      case 'draft': return "bg-slate-500 hover:bg-slate-600"
      default: return "bg-blue-500 hover:bg-blue-600"
    }
  }

  if (loading) return <div className="p-8"><Loader2 className="animate-spin" /></div>

  return (
    <div className="space-y-6">
      
      {/* HEADER */}
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-medium">Piani Editoriali</h3>
          <p className="text-sm text-slate-500">Gestisci le campagne mensili.</p>
        </div>

        {/* LINK DIRETTO AL WIZARD "STRATEGIST" */}
        <Link href={`/client/${clientId}/new-ped`}>
            <Button className="bg-violet-600 hover:bg-violet-700 text-white shadow-md">
                <Sparkles className="mr-2 h-4 w-4" /> Nuovo PED con AI
            </Button>
        </Link>
      </div>

      {/* LISTA PED */}
      {peds.length === 0 ? (
        <Card className="border-dashed border-2 bg-slate-50">
          <CardContent className="flex flex-col items-center justify-center py-12 text-slate-500">
            <CalendarDays className="h-12 w-12 mb-4 opacity-20" />
            <p className="mb-4">Nessun PED attivo.</p>
            <Link href={`/client/${clientId}/new-ped`}>
                <Button variant="outline">Crea Strategia con AI</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {peds.map((ped) => (
            <Card key={ped.id} className="group hover:border-blue-300 transition-colors cursor-pointer">
              <CardContent className="p-6 flex items-center justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold text-lg">{ped.title}</h4>
                    <Badge className={getStatusColor(ped.status)}>{ped.status}</Badge>
                  </div>
                  <div className="text-sm text-slate-500 flex items-center gap-4">
                    <span className="flex items-center gap-1">
                        <CalendarDays className="h-3 w-3"/> 
                        {new Date(ped.start_date).toLocaleDateString()} - {new Date(ped.end_date).toLocaleDateString()}
                    </span>
                    
                    {/* Icone Canali */}
                    <div className="flex gap-1 ml-2">
                        {ped.channels?.includes('instagram') && <Instagram className="h-3 w-3 text-pink-600" />}
                        {ped.channels?.includes('facebook') && <Facebook className="h-3 w-3 text-blue-600" />}
                        {ped.channels?.includes('linkedin') && <Linkedin className="h-3 w-3 text-blue-700" />}
                        {ped.channels?.includes('tiktok') && <Video className="h-3 w-3 text-black" />}
                    </div>
                  </div>
                </div>
                
                {/* APRI EDITOR */}
                <Link href={`/ped/${ped.id}`}>
                  <Button variant="ghost" className="text-slate-400 group-hover:text-blue-600 group-hover:bg-blue-50">
                    Apri Piano <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>

              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}