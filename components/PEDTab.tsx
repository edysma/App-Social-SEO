"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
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
import { CalendarDays, Plus, Loader2, ArrowRight, Instagram, Facebook, Linkedin, Video } from "lucide-react"

interface PEDTabProps {
  clientId: string
}

export function PEDTab({ clientId }: PEDTabProps) {
  const [peds, setPeds] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  
  // Stati Nuovo PED
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [objective, setObjective] = useState("")
  
  // Nuovi Stati Avanzati
  const [postCount, setPostCount] = useState(5)
  const [selectedChannels, setSelectedChannels] = useState<string[]>(["instagram", "facebook"])

  // Helper per gestire i canali
  const toggleChannel = (channel: string) => {
    setSelectedChannels(prev => 
      prev.includes(channel) ? prev.filter(c => c !== channel) : [...prev, channel]
    )
  }

  async function fetchPeds() {
    setLoading(true)
    const { data, error } = await supabase
      .from('peds')
      .select('*')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false })

    if (!error) setPeds(data || [])
    setLoading(false)
  }

  useEffect(() => {
    fetchPeds()
  }, [clientId])

  async function handleCreate() {
    if (!newTitle || !startDate || !endDate || selectedChannels.length === 0) {
        alert("Compila tutti i campi e seleziona almeno un canale.")
        return
    }

    setCreating(true)

    const { error } = await supabase
      .from('peds')
      .insert([
        {
          client_id: clientId,
          title: newTitle,
          start_date: startDate,
          end_date: endDate,
          objectives: [objective],
          channels: selectedChannels, // Salviamo i canali scelti
          posts_count: Number(postCount), // Salviamo il numero desiderato
          status: 'draft'
        }
      ])

    setCreating(false)

    if (error) {
      alert("Errore: " + error.message)
    } else {
      setOpen(false)
      // Reset form
      setNewTitle(""); setStartDate(""); setEndDate(""); setObjective("")
      setPostCount(5); setSelectedChannels(["instagram", "facebook"])
      fetchPeds()
      alert("Piano creato! Clicca su 'Apri Piano' per generare i contenuti.")
    }
  }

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
      
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-medium">Piani Editoriali</h3>
          <p className="text-sm text-slate-500">Gestisci le campagne mensili.</p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-2 h-4 w-4" /> Nuovo PED</Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Configura Piano</DialogTitle>
              <DialogDescription>Imposta durata, obiettivi e canali.</DialogDescription>
            </DialogHeader>
            
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label>Nome Campagna</Label>
                <Input placeholder="Es. Natale 2025" value={newTitle} onChange={e => setNewTitle(e.target.value)} />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Inizio</Label>
                  <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label>Fine</Label>
                  <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                </div>
              </div>

              <div className="grid gap-2">
                <Label>Obiettivo</Label>
                <Input placeholder="Es. Vendita promozionale" value={objective} onChange={e => setObjective(e.target.value)} />
              </div>

              {/* NUOVI SELETTORI */}
              <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label>Quantità Post</Label>
                    <Input type="number" min={1} max={30} value={postCount} onChange={e => setPostCount(Number(e.target.value))} />
                  </div>
                  <div className="grid gap-2">
                    <Label>Canali Attivi</Label>
                    <div className="flex gap-2">
                        <Button size="icon" type="button" variant={selectedChannels.includes('instagram') ? 'default' : 'outline'} onClick={() => toggleChannel('instagram')} className={selectedChannels.includes('instagram') ? 'bg-pink-600 hover:bg-pink-700' : ''}>
                            <Instagram className="h-4 w-4" />
                        </Button>
                        <Button size="icon" type="button" variant={selectedChannels.includes('facebook') ? 'default' : 'outline'} onClick={() => toggleChannel('facebook')} className={selectedChannels.includes('facebook') ? 'bg-blue-600 hover:bg-blue-700' : ''}>
                            <Facebook className="h-4 w-4" />
                        </Button>
                        <Button size="icon" type="button" variant={selectedChannels.includes('linkedin') ? 'default' : 'outline'} onClick={() => toggleChannel('linkedin')} className={selectedChannels.includes('linkedin') ? 'bg-blue-800 hover:bg-blue-900' : ''}>
                            <Linkedin className="h-4 w-4" />
                        </Button>
                        <Button size="icon" type="button" variant={selectedChannels.includes('tiktok') ? 'default' : 'outline'} onClick={() => toggleChannel('tiktok')} className={selectedChannels.includes('tiktok') ? 'bg-black hover:bg-gray-800' : ''}>
                            <Video className="h-4 w-4" />
                        </Button>
                    </div>
                  </div>
              </div>

            </div>
            <DialogFooter>
              <Button onClick={handleCreate} disabled={creating}>
                {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Crea Piano
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* LISTA PED */}
      {peds.length === 0 ? (
        <Card className="border-dashed border-2 bg-slate-50">
          <CardContent className="flex flex-col items-center justify-center py-12 text-slate-500">
            <CalendarDays className="h-12 w-12 mb-4 opacity-20" />
            <p>Nessun PED attivo.</p>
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
                    <div className="flex gap-1">
                        {ped.channels?.map((c: string) => (
                            <Badge key={c} variant="secondary" className="text-[10px] capitalize">{c}</Badge>
                        ))}
                    </div>
                    <Badge variant="outline">Target: {ped.posts_count || 5} Post</Badge>
                  </div>
                </div>
                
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