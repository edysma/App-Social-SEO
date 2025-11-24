"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { supabase } from "../../../lib/supabaseClient"
import { Button } from "../../../components/ui/button"
import { Card, CardContent, CardFooter } from "../../../components/ui/card"
import { Badge } from "../../../components/ui/badge"
import { Textarea } from "../../../components/ui/textarea"
import { CheckCircle2, XCircle, Loader2, Instagram, Facebook, Linkedin, Share2, Video, Image as ImageIcon, FileText, Send } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog"

export default function ClientReviewPage() {
  const params = useParams()
  const [ped, setPed] = useState<any>(null)
  const [posts, setPosts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  
  // Stati per la modale di rifiuto
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState("")
  const [processing, setProcessing] = useState(false)

  useEffect(() => {
    async function fetchData() {
      if (!params.token) return

      // 1. Trova il PED tramite il token segreto
      const { data: pedData, error: pedError } = await supabase
        .from('peds')
        .select('*, clients(name, logo_url)')
        .eq('share_token', params.token)
        .single()

      if (pedError || !pedData) {
        setLoading(false)
        return // Token non valido o PED non trovato
      }
      setPed(pedData)

      // 2. Carica i post
      const { data: postData } = await supabase
        .from('social_posts')
        .select('*')
        .eq('ped_id', pedData.id)
        .order('scheduled_at', { ascending: true })

      setPosts(postData || [])
      setLoading(false)
    }

    fetchData()
  }, [params.token])

  // Azione: Approva Post
  async function handleApprove(postId: string) {
    setProcessing(true)
    await updateStatus(postId, 'approved', null)
    setProcessing(false)
  }

  // Azione: Invia Rifiuto con Feedback
  async function handleReject() {
    if (!rejectingId || !feedback) return
    setProcessing(true)
    await updateStatus(rejectingId, 'changes_requested', feedback)
    setRejectingId(null)
    setFeedback("")
    setProcessing(false)
  }

  // API Call generica
  async function updateStatus(postId: string, status: string, feedbackText: string | null) {
    try {
        const response = await fetch("/api/client-review", {
            method: "POST",
            body: JSON.stringify({ postId, status, feedback: feedbackText }),
        })
        
        if (response.ok) {
            // Aggiorna UI locale
            setPosts(current => current.map(p => 
                p.id === postId ? { ...p, status: status, client_feedback: feedbackText } : p
            ))
        } else {
            alert("Errore nel salvare la risposta.")
        }
    } catch (e) { alert("Errore di connessione") }
  }

  // Helper Icone
  const getChannelIcon = (channel: string) => {
    switch(channel?.toLowerCase()) {
      case 'instagram': return <Instagram className="h-5 w-5 text-pink-600" />
      case 'facebook': return <Facebook className="h-5 w-5 text-blue-600" />
      case 'linkedin': return <Linkedin className="h-5 w-5 text-blue-700" />
      default: return <Share2 className="h-5 w-5 text-slate-500" />
    }
  }

  if (loading) return <div className="h-screen flex items-center justify-center bg-slate-50"><Loader2 className="animate-spin text-slate-400" /></div>
  if (!ped) return <div className="h-screen flex items-center justify-center bg-slate-50 text-slate-500">Link scaduto o non valido.</div>

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 sm:px-6">
      
      {/* HEADER CLIENTE */}
      <div className="max-w-3xl mx-auto mb-8 text-center space-y-2">
        <h1 className="text-2xl font-bold text-slate-900">Revisione Piano Editoriale</h1>
        <p className="text-slate-500">Cliente: {ped.clients?.name} • {ped.title}</p>
      </div>

      {/* LISTA POST */}
      <div className="max-w-2xl mx-auto space-y-8">
        {posts.map((post) => (
          <Card key={post.id} className={`overflow-hidden border-0 shadow-sm ${post.status === 'approved' ? 'ring-2 ring-green-500' : post.status === 'changes_requested' ? 'ring-2 ring-red-500' : ''}`}>
            
            {/* HEADER POST */}
            <div className="bg-white p-4 flex items-center justify-between border-b border-slate-100">
                <div className="flex items-center gap-3">
                    <div className="bg-slate-100 p-2 rounded-full">
                        {getChannelIcon(post.channel)}
                    </div>
                    <div>
                        <p className="text-sm font-semibold text-slate-900">Post per {post.channel}</p>
                        <p className="text-xs text-slate-500">{post.scheduled_at || "Data da definire"}</p>
                    </div>
                </div>
                <Badge variant={post.status === 'approved' ? 'default' : 'outline'} className={post.status === 'approved' ? 'bg-green-600' : ''}>
                    {post.status === 'approved' ? 'Approvato' : post.status === 'changes_requested' ? 'Modifiche Richieste' : 'In attesa'}
                </Badge>
            </div>

            {/* CONTENUTO */}
            <div className="p-0">
                {post.media_url && (
                    <img src={post.media_url} alt="Anteprima" className="w-full h-auto max-h-[500px] object-cover" />
                )}
                <div className="p-6">
                    <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">{post.copy_text}</p>
                </div>
            </div>

            {/* FEEDBACK SE PRESENTE */}
            {post.status === 'changes_requested' && post.client_feedback && (
                <div className="bg-red-50 p-4 border-t border-red-100 mx-6 mb-6 rounded-lg">
                    <p className="text-xs font-bold text-red-800 mb-1">TUE NOTE:</p>
                    <p className="text-sm text-red-700 italic">"{post.client_feedback}"</p>
                </div>
            )}

            {/* AZIONI (Solo se non è già approvato) */}
            {post.status !== 'approved' && (
                <CardFooter className="bg-slate-50 p-4 flex gap-3 justify-end border-t border-slate-100">
                    <Button variant="outline" className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700" onClick={() => setRejectingId(post.id)} disabled={processing}>
                        <XCircle className="mr-2 h-4 w-4" /> Richiedi Modifiche
                    </Button>
                    <Button className="bg-green-600 hover:bg-green-700 text-white" onClick={() => handleApprove(post.id)} disabled={processing}>
                        <CheckCircle2 className="mr-2 h-4 w-4" /> Approva
                    </Button>
                </CardFooter>
            )}
          </Card>
        ))}
      </div>

      {/* MODALE FEEDBACK */}
      <Dialog open={!!rejectingId} onOpenChange={(open) => !open && setRejectingId(null)}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Richiedi Modifiche</DialogTitle>
                <DialogDescription>Spiega cosa c'è da cambiare in questo post.</DialogDescription>
            </DialogHeader>
            <Textarea 
                placeholder="Es. Il tono è troppo formale, cambia l'immagine..." 
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                className="min-h-[100px]"
            />
            <DialogFooter>
                <Button variant="outline" onClick={() => setRejectingId(null)}>Annulla</Button>
                <Button className="bg-red-600 hover:bg-red-700" onClick={handleReject} disabled={!feedback}>
                    Invia Feedback
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}