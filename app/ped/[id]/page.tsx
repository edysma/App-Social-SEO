"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { supabase } from "../../../lib/supabaseClient"
import { Button } from "../../../components/ui/button"
import { Card, CardContent, CardFooter } from "../../../components/ui/card"
import { Badge } from "../../../components/ui/badge"
import { Textarea } from "../../../components/ui/textarea" 
import { ArrowLeft, Sparkles, Share2, ImagePlus, Calendar, Instagram, Facebook, Linkedin, Video, Image as ImageIcon, FileText, Loader2, Plus, Save, X, Pencil, Check } from "lucide-react"

export default function PEDEditor() {
  const params = useParams()
  const router = useRouter()
  const [ped, setPed] = useState<any>(null)
  const [posts, setPosts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  
  // Stato per l'immagine in caricamento
  const [generatingImgId, setGeneratingImgId] = useState<string | null>(null)

  // Stati per la MODIFICA MANUALE
  const [editingPostId, setEditingPostId] = useState<string | null>(null)
  const [editCopy, setEditCopy] = useState("")
  const [editPrompt, setEditPrompt] = useState("")

  // Stati per la CONDIVISIONE
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    fetchData()
  }, [params.id])

  async function fetchData() {
    if (!params.id) return
    const { data: pedData, error: pedError } = await supabase
      .from('peds')
      .select('*, clients(name)')
      .eq('id', params.id)
      .single()

    if (pedError) { alert("Errore caricamento PED"); return }
    setPed(pedData)

    const { data: postData } = await supabase
      .from('social_posts')
      .select('*')
      .eq('ped_id', params.id)
      .order('scheduled_at', { ascending: true })

    setPosts(postData || [])
    setLoading(false)
  }

  // --- FUNZIONE CONDIVISIONE ---
  async function handleShare() {
    try {
        const response = await fetch("/api/share-ped", {
            method: "POST",
            body: JSON.stringify({ pedId: params.id }),
        })
        const data = await response.json()
        if (data.success) {
            navigator.clipboard.writeText(data.link)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
            alert("Link copiato! Invialo al cliente.")
        } else {
            alert("Errore condivisione")
        }
    } catch (e) { alert("Errore server") }
  }

  // --- FUNZIONI AI ---
  async function handleGenerateAI() {
    setGenerating(true)
    try {
      const response = await fetch("/api/generate-ped", {
        method: "POST",
        body: JSON.stringify({ pedId: params.id }),
      })
      const data = await response.json()
      if (data.success) {
        alert(`Generati ${data.count} post!`)
        fetchData()
      } else {
        alert("Errore: " + data.error)
      }
    } catch (e) { alert("Errore server") }
    setGenerating(false)
  }

  async function handleGenerateImage(post: any) {
    if (!post.media_prompt) {
        alert("Prompt mancante. Scrivine uno cliccando su Modifica.")
        return
    }
    setGeneratingImgId(post.id)
    try {
        const response = await fetch("/api/generate-image", {
            method: "POST",
            body: JSON.stringify({ postId: post.id, prompt: post.media_prompt }),
        })
        const data = await response.json()
        if (data.success) {
            setPosts(current => current.map(p => p.id === post.id ? { ...p, media_url: data.imageUrl } : p))
        } else {
            alert("Errore Immagine: " + data.error)
        }
    } catch (e) { alert("Errore connessione") }
    setGeneratingImgId(null)
  }

  // --- FUNZIONI MODIFICA MANUALE ---
  function startEditing(post: any) {
    setEditingPostId(post.id)
    setEditCopy(post.copy_text || "")
    setEditPrompt(post.media_prompt || "")
  }

  function cancelEditing() {
    setEditingPostId(null)
    setEditCopy("")
    setEditPrompt("")
  }

  async function saveEditing(postId: string) {
    try {
      const response = await fetch("/api/update-post", {
        method: "POST",
        body: JSON.stringify({ 
            postId: postId, 
            copyText: editCopy, 
            mediaPrompt: editPrompt 
        }),
      })
      
      const result = await response.json()

      if (response.ok) {
        setPosts(current => current.map(p => 
            p.id === postId ? { ...p, copy_text: editCopy, media_prompt: editPrompt } : p
        ))
        setEditingPostId(null)
      } else {
        alert("Errore salvataggio: " + (result.error || "Errore sconosciuto"))
      }
    } catch (e) { alert("Errore di rete o file API mancante") }
  }

  // --- HELPER ICONE ---
  const getChannelIcon = (channel: string) => {
    switch(channel?.toLowerCase()) {
      case 'instagram': return <Instagram className="h-4 w-4 text-pink-600" />
      case 'facebook': return <Facebook className="h-4 w-4 text-blue-600" />
      case 'linkedin': return <Linkedin className="h-4 w-4 text-blue-700" />
      default: return <Share2 className="h-4 w-4 text-slate-500" />
    }
  }

  const getTypeIcon = (type: string) => {
    switch(type?.toLowerCase()) {
      case 'video': return <Video className="h-3 w-3 mr-1" />
      case 'image': return <ImageIcon className="h-3 w-3 mr-1" />
      default: return <FileText className="h-3 w-3 mr-1" />
    }
  }

  if (loading) return <div className="h-screen flex items-center justify-center"><Loader2 className="animate-spin text-slate-400" /></div>
  if (!ped) return <div className="p-8">Piano non trovato.</div>

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      
      {/* HEADER */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-20 shadow-sm">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Indietro
          </Button>
          <div className="h-6 w-1 bg-slate-200" />
          <div>
            <div className="flex items-center gap-2">
               <h1 className="text-lg font-bold">{ped.title}</h1>
               <Badge variant="outline" className="capitalize">{ped.status}</Badge>
            </div>
            <p className="text-xs text-slate-500">Cliente: {ped.clients?.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
            <Button variant="outline" className="gap-2 text-slate-600" onClick={handleShare}>
                {copied ? <Check className="h-4 w-4 text-green-600" /> : <Share2 className="h-4 w-4" />}
                {copied ? "Link Copiato!" : "Invia al Cliente"}
            </Button>

            <Button 
              className="gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 text-white border-0 hover:opacity-90 shadow-md transition-all hover:scale-105"
              onClick={handleGenerateAI}
              disabled={generating}
            >
                {generating ? <span className="animate-spin">⏳</span> : <Sparkles className="h-4 w-4" />}
                {generating ? "Sto creando..." : "Genera Tutto (AI)"}
            </Button>
        </div>
      </header>

      {/* MATRIX */}
      <main className="flex-1 p-6 overflow-auto">
        {posts.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl bg-white/50 min-h-[400px]">
             <Sparkles className="h-12 w-12 mb-4 text-violet-300" />
             <p className="mb-6">Nessun post. Inizia generando una bozza.</p>
             <div className="flex gap-4">
                <Button variant="outline" className="gap-2"><Plus className="h-4 w-4" /> Manuale</Button>
                <Button className="gap-2 bg-violet-600 text-white" onClick={handleGenerateAI} disabled={generating}>
                    Genera AI
                </Button>
             </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-20">
            {posts.map(post => {
                const isEditing = editingPostId === post.id
                
                return (
                <Card key={post.id} className={`group transition-all border-slate-200 flex flex-col h-full overflow-hidden ${isEditing ? 'ring-2 ring-blue-500 shadow-xl scale-[1.02] z-10' : 'hover:shadow-lg'}`}>
                    
                    {/* AREA MEDIA */}
                    {!isEditing && (
                        <div className="aspect-square bg-slate-100 relative group-hover:bg-slate-200 transition-colors flex items-center justify-center overflow-hidden">
                            {post.media_url ? (
                                <img src={post.media_url} alt="Media" className="object-cover w-full h-full hover:scale-105 transition-transform duration-500" />
                            ) : (
                                <div className="text-center p-4 w-full">
                                    {generatingImgId === post.id ? (
                                        <div className="flex flex-col items-center gap-2 text-violet-600 animate-pulse">
                                            <Loader2 className="h-8 w-8 animate-spin" />
                                            <span className="text-xs font-medium">Creo pixel...</span>
                                        </div>
                                    ) : (
                                        <Button 
                                            variant="ghost" 
                                            className="flex flex-col gap-2 h-full w-full py-8 text-slate-400 hover:text-violet-600 hover:bg-white/50"
                                            onClick={() => handleGenerateImage(post)}
                                        >
                                            <ImagePlus className="h-8 w-8" />
                                            <span className="text-xs">Genera Visual</span>
                                        </Button>
                                    )}
                                </div>
                            )}
                            <div className="absolute top-2 right-2 bg-white/90 p-1.5 rounded-full shadow-sm backdrop-blur-sm">
                                {getChannelIcon(post.channel)}
                            </div>
                        </div>
                    )}

                    {/* AREA CONTENUTO */}
                    <CardContent className="p-4 flex-1 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                             <div className="flex gap-2">
                                <Badge variant="outline" className="text-[10px] h-5 px-1.5">{getTypeIcon(post.post_type)} {post.post_type}</Badge>
                                <span className="text-xs text-slate-400 flex items-center"><Calendar className="h-3 w-3 mr-1"/> {post.scheduled_at}</span>
                             </div>
                        </div>

                        {isEditing ? (
                            <div className="space-y-3 animate-in fade-in">
                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase">Copy Post</label>
                                    <Textarea value={editCopy} onChange={e => setEditCopy(e.target.value)} className="text-sm min-h-[100px]" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase text-violet-600">Prompt Immagine</label>
                                    <Textarea value={editPrompt} onChange={e => setEditPrompt(e.target.value)} className="text-xs min-h-[80px] bg-violet-50 border-violet-100 font-mono" placeholder="Descrivi immagine..." />
                                    <p className="text-[10px] text-slate-400 mt-1">Modifica qui per correggere errori prima di generare.</p>
                                </div>
                            </div>
                        ) : (
                            <p className="text-sm text-slate-700 leading-relaxed line-clamp-6 whitespace-pre-wrap">{post.copy_text}</p>
                        )}
                    </CardContent>

                    {/* FOOTER */}
                    <CardFooter className="p-3 border-t bg-slate-50 flex justify-between items-center gap-2">
                       {!isEditing ? (
                           <>
                             <span className="text-xs text-slate-400 truncate max-w-[120px]" title={post.media_prompt}>🎨 {post.media_prompt?.substring(0, 15)}...</span>
                             <Button variant="ghost" size="sm" className="h-7 text-xs hover:text-blue-600 gap-1" onClick={() => startEditing(post)}>
                               <Pencil className="h-3 w-3" /> Modifica
                             </Button>
                           </>
                       ) : (
                           <div className="flex w-full gap-2">
                               <Button variant="outline" size="sm" className="flex-1 h-8 text-xs" onClick={cancelEditing}><X className="h-3 w-3 mr-1" /> Annulla</Button>
                               <Button size="sm" className="flex-1 h-8 text-xs bg-blue-600 hover:bg-blue-700" onClick={() => saveEditing(post.id)}><Save className="h-3 w-3 mr-1" /> Salva</Button>
                           </div>
                       )}
                    </CardFooter>
                </Card>
                )
            })}
          </div>
        )}
      </main>
    </div>
  )
}