"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { supabase } from "../../../lib/supabaseClient"
import { Button } from "../../../components/ui/button"
import { Card, CardFooter } from "../../../components/ui/card"
import { Badge } from "../../../components/ui/badge"
import { Textarea } from "../../../components/ui/textarea"
import { CheckCircle2, XCircle, Loader2, Instagram, Facebook, Linkedin, Share2, Video, Check, ChevronLeft, ChevronRight, Layers, FileText, Image as ImageIcon } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../../../components/ui/dialog"

export default function ClientReviewPage() {
  const params = useParams()
  const [ped, setPed] = useState<any>(null)
  const [posts, setPosts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  
  // Stati interazione
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState("")
  const [processing, setProcessing] = useState(false)
  const [reviewCompleted, setReviewCompleted] = useState(false)
  
  // Stato per gestire lo scorrimento delle immagini (caroselli)
  const [sliders, setSliders] = useState<{[key: string]: number}>({})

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
        return 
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

  // Gestione Slider Immagini
  const moveSlider = (postId: string, direction: 'prev' | 'next', total: number) => {
    setSliders(prev => {
      const current = prev[postId] || 0
      let nextIndex = direction === 'next' ? current + 1 : current - 1
      if (nextIndex < 0) nextIndex = total - 1
      if (nextIndex >= total) nextIndex = 0
      return { ...prev, [postId]: nextIndex }
    })
  }

  // Azioni Approvazione/Rifiuto
  async function handleApprove(postId: string) {
    setProcessing(true)
    await updateStatus(postId, 'approved', null)
    setProcessing(false)
  }

  async function handleReject() {
    if (!rejectingId || !feedback) return
    setProcessing(true)
    await updateStatus(rejectingId, 'changes_requested', feedback)
    setRejectingId(null)
    setFeedback("")
    setProcessing(false)
  }

  async function updateStatus(postId: string, status: string, feedbackText: string | null) {
    try {
        const response = await fetch("/api/client-review", {
            method: "POST",
            body: JSON.stringify({ 
                action: 'update_post', 
                postId, 
                status, 
                feedback: feedbackText 
            }),
        })
        
        if (response.ok) {
            setPosts(current => current.map(p => 
                p.id === postId ? { ...p, status: status, client_feedback: feedbackText } : p
            ))
        } else {
            alert("Errore nel salvare la risposta.")
        }
    } catch (e) { alert("Errore di connessione") }
  }

  // Funzione Finale: Conclude la revisione e aggiorna lo stato del PED
  const handleFinishReview = async () => {
      if (!confirm("Sei sicuro di voler inviare la revisione?")) return;
      
      setProcessing(true);
      try {
          const response = await fetch("/api/client-review", {
              method: "POST",
              body: JSON.stringify({ 
                  action: 'complete_review', 
                  pedId: ped.id 
              }),
          });
          
          if (response.ok) {
              setReviewCompleted(true);
          } else {
              alert("Errore nell'invio del feedback.");
          }
      } catch (e) {
          alert("Errore di connessione");
      }
      setProcessing(false);
  }

  // Helper UI
  const getChannelIcon = (channel: string) => {
    switch(channel?.toLowerCase()) {
      case 'instagram': return <Instagram className="h-5 w-5 text-pink-600" />
      case 'facebook': return <Facebook className="h-5 w-5 text-blue-600" />
      case 'linkedin': return <Linkedin className="h-5 w-5 text-blue-700" />
      case 'tiktok': return <Video className="h-5 w-5 text-black" />
      default: return <Share2 className="h-5 w-5 text-slate-500" />
    }
  }

  const getTypeIcon = (type: string) => {
    const t = type?.toLowerCase() || ""
    if(t.includes('video') || t.includes('reel')) return <Video className="h-4 w-4 mr-1" />
    if(t.includes('carousel')) return <Layers className="h-4 w-4 mr-1" />
    return <ImageIcon className="h-4 w-4 mr-1" />
  }

  if (loading) return <div className="h-screen flex items-center justify-center bg-slate-50"><Loader2 className="animate-spin text-slate-400" /></div>
  if (!ped) return <div className="h-screen flex items-center justify-center bg-slate-50 text-slate-500">Link scaduto o non valido.</div>

  if (reviewCompleted) {
      return (
          <div className="h-screen flex flex-col items-center justify-center bg-slate-50 text-center p-6">
              <div className="bg-green-100 p-4 rounded-full mb-4">
                  <CheckCircle2 className="h-12 w-12 text-green-600" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900 mb-2">Grazie!</h1>
              <p className="text-slate-600 max-w-md">Il tuo feedback è stato inviato al Social Media Manager. Il team analizzerà le tue richieste e procederà con la pubblicazione dei post approvati.</p>
              <Button variant="outline" className="mt-8" onClick={() => setReviewCompleted(false)}>Torna ai post</Button>
          </div>
      )
  }

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 sm:px-6 pb-24">
      
      {/* HEADER */}
      <div className="max-w-3xl mx-auto mb-8 text-center space-y-2">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-white shadow-sm text-lg font-bold text-violet-600 mb-2">
            {ped.clients?.name.substring(0,1)}
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Revisione Piano Editoriale</h1>
        <p className="text-slate-500">{ped.clients?.name} • {ped.title}</p>
      </div>

      {/* LISTA POST */}
      <div className="max-w-2xl mx-auto space-y-8">
        {posts.map((post) => {
            // Logica visualizzazione media
            const mediaUrls = Array.isArray(post.media_urls) && post.media_urls.length > 0 
                ? post.media_urls 
                : (post.media_url ? [post.media_url] : []);
            
            const currentIdx = sliders[post.id] || 0
            const currentImage = mediaUrls[currentIdx]
            const hasMultiple = mediaUrls.length > 1

            return (
          <Card key={post.id} className={`overflow-hidden border-0 shadow-sm transition-all ${post.status === 'approved' ? 'ring-2 ring-green-500/50' : post.status === 'changes_requested' ? 'ring-2 ring-red-500/50' : ''}`}>
            
            {/* HEADER POST (Canale + Placement) */}
            <div className="bg-white p-4 flex items-center justify-between border-b border-slate-100">
                <div className="flex items-center gap-3">
                    <div className="bg-slate-50 p-2 rounded-full border border-slate-100">
                        {getChannelIcon(post.channel)}
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-slate-900 capitalize">{post.channel}</p>
                            <Badge variant="secondary" className="text-[10px] h-5 px-1.5 font-normal text-slate-500 bg-slate-100">
                                {getTypeIcon(post.post_type)} {post.post_type}
                            </Badge>
                        </div>
                        <p className="text-xs text-slate-400">{post.scheduled_at ? new Date(post.scheduled_at).toLocaleDateString() : "Data da definire"}</p>
                    </div>
                </div>
                <Badge variant={post.status === 'approved' ? 'default' : 'outline'} className={post.status === 'approved' ? 'bg-green-600 hover:bg-green-600' : post.status === 'changes_requested' ? 'text-red-600 border-red-200 bg-red-50' : 'text-slate-500'}>
                    {post.status === 'approved' ? 'Approvato' : post.status === 'changes_requested' ? 'Modifiche Richieste' : 'In attesa'}
                </Badge>
            </div>

            {/* MEDIA VIEWER (SLIDER) */}
            {currentImage && (
                <div className="relative bg-slate-100 border-b border-slate-100">
                    <div className="w-full flex justify-center bg-black/5">
                        <img src={currentImage} alt="Anteprima" className="max-h-[600px] w-auto object-contain" />
                    </div>
                    
                    {/* Controlli Slider */}
                    {hasMultiple && (
                        <>
                            <Button variant="secondary" size="icon" className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full shadow-lg bg-white/80 hover:bg-white" onClick={() => moveSlider(post.id, 'prev', mediaUrls.length)}>
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <Button variant="secondary" size="icon" className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full shadow-lg bg-white/80 hover:bg-white" onClick={() => moveSlider(post.id, 'next', mediaUrls.length)}>
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                                {mediaUrls.map((_: any, idx: number) => (
                                    <div key={idx} className={`h-1.5 w-1.5 rounded-full shadow-sm ${idx === currentIdx ? 'bg-white scale-125' : 'bg-white/50'}`} />
                                ))}
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* COPY */}
            <div className="p-6">
                <p className="text-slate-800 whitespace-pre-wrap leading-relaxed text-sm">{post.copy_text}</p>
            </div>

            {/* FEEDBACK ALERT */}
            {post.status === 'changes_requested' && post.client_feedback && (
                <div className="bg-red-50 p-4 border-t border-red-100 mx-6 mb-6 rounded-lg">
                    <p className="text-xs font-bold text-red-800 mb-1">LE TUE NOTE:</p>
                    <p className="text-sm text-red-700 italic">"{post.client_feedback}"</p>
                </div>
            )}

            {/* AZIONI */}
            <CardFooter className="bg-slate-50 p-4 flex gap-3 justify-end border-t border-slate-100">
                {post.status === 'approved' ? (
                    <div className="w-full text-center text-sm text-green-600 font-medium py-1 flex items-center justify-center gap-2">
                        <CheckCircle2 className="h-4 w-4" /> Contenuto Approvato
                    </div>
                ) : (
                    <>
                        <Button variant="outline" className="flex-1 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setRejectingId(post.id)} disabled={processing}>
                            <XCircle className="mr-2 h-4 w-4" /> Richiedi Modifiche
                        </Button>
                        <Button className="flex-1 bg-green-600 hover:bg-green-700 text-white" onClick={() => handleApprove(post.id)} disabled={processing}>
                            <CheckCircle2 className="mr-2 h-4 w-4" /> Approva
                        </Button>
                    </>
                )}
            </CardFooter>
          </Card>
        )})}
      </div>

      {/* MODALE FEEDBACK */}
      <Dialog open={!!rejectingId} onOpenChange={(open) => !open && setRejectingId(null)}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Richiedi Modifiche</DialogTitle>
                <DialogDescription>Cosa vorresti cambiare in questo post?</DialogDescription>
            </DialogHeader>
            <Textarea 
                placeholder="Es. Cambia la foto, il testo è troppo lungo..." 
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                className="min-h-[100px]"
            />
            <DialogFooter>
                <Button variant="outline" onClick={() => setRejectingId(null)}>Annulla</Button>
                <Button className="bg-red-600 hover:bg-red-700 text-white" onClick={handleReject} disabled={!feedback}>
                    Invia Feedback
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* BARRA FISSA BOTTOM - CONFERMA REVISIONE */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 p-4 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] flex justify-center items-center z-50">
          <div className="max-w-2xl w-full flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="text-sm text-slate-500 text-center sm:text-left">
                Hai finito di controllare i post? 
                <span className="hidden sm:inline"> Invia la conferma al tuo Social Media Manager.</span>
              </div>
              <Button onClick={handleFinishReview} disabled={processing} className="bg-slate-900 text-white hover:bg-slate-800 w-full sm:w-auto shadow-md transition-all hover:scale-105">
                  <Check className="mr-2 h-4 w-4" /> Conferma Revisione
              </Button>
          </div>
      </div>

    </div>
  )
}