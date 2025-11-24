"use client"

import { useEffect, useState } from "react"
import Link from "next/link" // <--- Fondamentale per cambiare pagina
import { supabase } from "../lib/supabaseClient"
import { Button } from "./ui/button"
import { Card, CardContent } from "./ui/card"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import { Badge } from "./ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog"
import { CalendarDays, Plus, Loader2, ArrowRight } from "lucide-react"

interface PEDTabProps {
  clientId: string
}

export function PEDTab({ clientId }: PEDTabProps) {
  const [peds, setPeds] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  
  // Stati per il modulo "Nuovo PED"
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [objective, setObjective] = useState("")

  // 1. Scarica i PED esistenti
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

  // 2. Crea un Nuovo PED
  async function handleCreate() {
    if (!newTitle || !startDate || !endDate) return

    setCreating(true)

    const { error } = await supabase
      .from('peds')
      .insert([
        {
          client_id: clientId,
          title: newTitle,
          start_date: startDate,
          end_date: endDate,
          objectives: [objective], // Salviamo come array JSON
          status: 'draft'
        }
      ])

    setCreating(false)

    if (error) {
      alert("Errore: " + error.message)
    } else {
      setOpen(false)
      setNewTitle("")
      setStartDate("")
      setEndDate("")
      setObjective("")
      fetchPeds() // Ricarica la lista
      alert("Piano creato! Ora possiamo generare i post.")
    }
  }

  // Funzione helper per i colori degli stati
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
      
      {/* HEADER DELLA SCHEDA */}
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-medium">Piani Editoriali</h3>
          <p className="text-sm text-slate-500">Gestisci le campagne mensili e i calendari.</p>
        </div>

        {/* MODALE NUOVO PED */}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" /> Nuovo PED
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Crea Nuovo Piano Editoriale</DialogTitle>
              <DialogDescription>Definisci il periodo e l'obiettivo principale.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label>Nome Piano</Label>
                <Input placeholder="Es. Novembre 2025 - Black Friday" value={newTitle} onChange={e => setNewTitle(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Data Inizio</Label>
                  <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label>Data Fine</Label>
                  <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                </div>
              </div>
              <div className="grid gap-2">
                <Label>Obiettivo Principale</Label>
                <Input placeholder="Es. Aumentare vendite e traffico sito" value={objective} onChange={e => setObjective(e.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleCreate} disabled={creating}>
                {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Crea Piano
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* LISTA DEI PED */}
      {peds.length === 0 ? (
        <Card className="border-dashed border-2 bg-slate-50">
          <CardContent className="flex flex-col items-center justify-center py-12 text-slate-500">
            <CalendarDays className="h-12 w-12 mb-4 opacity-20" />
            <p>Nessun PED attivo. Creane uno nuovo per iniziare.</p>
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
                    <span>📅 {new Date(ped.start_date).toLocaleDateString()} - {new Date(ped.end_date).toLocaleDateString()}</span>
                    <span>🎯 {ped.objectives?.[0] || "Nessun obiettivo"}</span>
                  </div>
                </div>
                
                {/* LINK ALLA PAGINA EDITOR */}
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