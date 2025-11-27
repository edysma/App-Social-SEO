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
import { CalendarDays, Plus, Loader2, ArrowRight, Instagram, Facebook, Linkedin, Video, Sparkles, Trash2, Pencil, Check, X } from "lucide-react"

interface PEDTabProps {
  clientId: string
}

export function PEDTab({ clientId }: PEDTabProps) {
  const [peds, setPeds] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  
  // Stati per la creazione
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [objective, setObjective] = useState("")
  const [postCount, setPostCount] = useState(5)
  const [selectedChannels, setSelectedChannels] = useState<string[]>(["instagram", "facebook"])

  // Stati per la RINOMINA
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState("")

  // Helper canali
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

  // CREAZIONE NUOVO PED
  async function handleCreate() {
    if (!newTitle || !startDate || !endDate || selectedChannels.length === 0) {
        alert("Compila tutti i campi.")
        return
    }
    setCreating(true)
    const { error } = await supabase.from('peds').insert([{
        client_id: clientId,
        title: newTitle,
        start_date: startDate,
        end_date: endDate,
        objectives: [objective],
        channels: selectedChannels,
        posts_count: Number(postCount),
        status: 'draft'
    }])
    setCreating(false)
    if (error) alert("Errore: " + error.message)
    else {
        setOpen(false); setNewTitle(""); setStartDate(""); setEndDate(""); setObjective("");
        fetchPeds();
    }
  }

  // ELIMINAZIONE PED
  async function handleDelete(id: string, e: React.MouseEvent) {
      e.stopPropagation(); // Evita click involontari
      if (!confirm("Sei sicuro di voler eliminare questo Piano e tutti i suoi post?")) return;

      // Nota: Supabase dovrebbe avere "Cascade delete" attivo sulle foreign key, 
      // altrimenti dovremmo cancellare prima i post. Proviamo diretto.
      const { error } = await supabase.from('peds').delete().eq('id', id);
      
      if (error) alert("Errore eliminazione: " + error.message);
      else fetchPeds();
  }

  // INIZIO MODIFICA TITOLO
  const startEditing = (ped: any, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setEditingId(ped.id);
      setEditTitle(ped.title);
  }

  // SALVATAGGIO TITOLO
  const saveTitle = async (id: string, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const { error } = await supabase.from('peds').update({ title: editTitle }).eq('id', id);
      if (!error) {
          setEditingId(null);
          fetchPeds();
      }
  }

  const cancelEditing = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setEditingId(null);
  }

  // HELPER VISIVI
  const getStatusInfo = (status: string) => {
    switch(status) {
      case 'approved': return { label: 'Approvato', color: 'bg-green-500 hover:bg-green-600' };
      case 'changes_requested': return { label: 'Richieste Modifiche', color: 'bg-red-500 hover:bg-red-600' };
      case 'draft': return { label: 'Bozza', color: 'bg-slate-500 hover:bg-slate-600' };
      default: return { label: status, color: 'bg-gray-500' };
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

        {/* LINK AL WIZARD */}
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
          {peds.map((ped) => {
            const statusInfo = getStatusInfo(ped.status);
            const isEditing = editingId === ped.id;

            return (
            <Card key={ped.id} className={`group hover:border-blue-300 transition-colors cursor-pointer ${ped.status === 'changes_requested' ? 'border-l-4 border-l-red-500' : ''}`}>
              <CardContent className="p-6 flex items-center justify-between">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-3">
                    
                    {/* TITOLO EDITABILE */}
                    {isEditing ? (
                        <div className="flex items-center gap-1" onClick={e => e.preventDefault()}>
                            <Input 
                                value={editTitle} 
                                onChange={e => setEditTitle(e.target.value)} 
                                className="h-8 w-[300px] font-bold"
                                autoFocus
                                onClick={e => e.stopPropagation()}
                            />
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-green-600" onClick={(e) => saveTitle(ped.id, e)}><Check className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-red-600" onClick={cancelEditing}><X className="h-4 w-4" /></Button>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 group/title">
                            <h4 className="font-semibold text-lg">{ped.title}</h4>
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-6 w-6 text-slate-300 opacity-0 group-hover/title:opacity-100 transition-opacity hover:text-blue-600"
                                onClick={(e) => startEditing(ped, e)}
                            >
                                <Pencil className="h-3 w-3" />
                            </Button>
                        </div>
                    )}

                    {/* BADGE STATO TRADOTTO */}
                    <Badge className={statusInfo.color}>{statusInfo.label}</Badge>
                  </div>

                  <div className="text-sm text-slate-500 flex items-center gap-4">
                    <span className="flex items-center gap-1">
                        <CalendarDays className="h-3 w-3"/> 
                        {new Date(ped.start_date).toLocaleDateString()} - {new Date(ped.end_date).toLocaleDateString()}
                    </span>
                    
                    <div className="flex gap-1 ml-2">
                        {ped.channels?.includes('instagram') && <Instagram className="h-3 w-3 text-pink-600" />}
                        {ped.channels?.includes('facebook') && <Facebook className="h-3 w-3 text-blue-600" />}
                        {ped.channels?.includes('linkedin') && <Linkedin className="h-3 w-3 text-blue-700" />}
                        {ped.channels?.includes('tiktok') && <Video className="h-3 w-3 text-black" />}
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                    {/* TASTO ELIMINA */}
                    <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-slate-300 hover:text-red-600 hover:bg-red-50 transition-colors mr-2"
                        onClick={(e) => handleDelete(ped.id, e)}
                        title="Elimina Piano"
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>

                    {/* APRI PIANO */}
                    <Link href={`/ped/${ped.id}`}>
                    <Button variant="ghost" className="text-slate-400 group-hover:text-blue-600 group-hover:bg-blue-50">
                        Apri Piano <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                    </Link>
                </div>

              </CardContent>
            </Card>
          )})}
        </div>
      )}
    </div>
  )
}