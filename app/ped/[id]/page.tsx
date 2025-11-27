"use client"

import { useEffect, useState, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import { supabase } from "../../../lib/supabaseClient"
import { Button } from "../../../components/ui/button"
import { Card, CardContent, CardFooter } from "../../../components/ui/card"
import { Badge } from "../../../components/ui/badge"
import { 
  ArrowLeft, Sparkles, Share2, ImagePlus, Calendar, Instagram, Facebook, Linkedin, 
  Video, Image as ImageIcon, FileText, Loader2, Plus, Pencil, Check, Layers, UploadCloud, Edit, Copy, Trash2, AlertCircle 
} from "lucide-react"
import { PostEditorSheet } from "../../../components/PostEditorSheet"

export default function PEDEditor() {
  const params = useParams()
  const router = useRouter()
  const [ped, setPed] = useState<any>(null)
  const [posts, setPosts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [copied, setCopied] = useState(false)
  
  // Stato per l'upload
  const [uploadingId, setUploadingId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  // Stato per l'editor laterale
  const [activePost, setActivePost] = useState<any | null>(null)
  const [isEditorOpen, setIsEditorOpen] = useState(false)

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

    if (pedError) { return }
    setPed(pedData)

    const { data: postData } = await supabase
      .from('social_posts')
      .select('*')
      .eq('ped_id', params.id)
      .order('scheduled_at', { ascending: true })

    setPosts(postData || [])
    setLoading(false)
  }

  // --- GESTIONE UPLOAD MANUALE ---
  const triggerUpload = (postId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setUploadingId(postId)
    // Timeout per assicurarsi che il ref sia montato
    setTimeout(() => {
        if (fileInputRef.current) {
            fileInputRef.current.click()
        }
    }, 0)
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    const postId = uploadingId
    
    if (!file || !postId) return

    try {
        const fileName = `upload_${postId}_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '')}`
        
        const { error: uploadError } = await supabase.storage
            .from('generated-media')
            .upload(fileName, file)

        if (uploadError) throw uploadError

        const { data: publicUrlData } = supabase.storage
            .from('generated-media')
            .getPublicUrl(fileName)
        
        const newUrl = publicUrlData.publicUrl

        // LOGICA ARRAY (Carosello)
        const post = posts.find(p => p.id === postId)
        const currentUrls = Array.isArray(post?.media_urls) ? post.media_urls : []
        const updatedUrls = [newUrl, ...currentUrls]

        // Aggiorniamo SOLO la colonna 'media_urls' (quella nuova)
        const { error: dbError } = await supabase
            .from('social_posts')
            .update({ 
                media_urls: updatedUrls 
            })
            .eq('id', postId)

        if (dbError) throw dbError

        setPosts(current => current.map(p => p.id === postId ? { ...p, media_url: newUrl, media_urls: updatedUrls } : p))

    } catch (error: any) {
        alert("Errore Upload: " + error.message)
    } finally {
        setUploadingId(null)
        if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  // --- ALTRE AZIONI ---
  const openEditor = (post: any) => {
    setActivePost(post)
    setIsEditorOpen(true)
  }

  const handleSavePost = async (postId: string, updates: any) => {
    try {
        // Se stiamo salvando un post rifiutato, lo riportiamo in bozza per togliere l'alert rosso
        // (Opzionale: potresti volerlo mantenere 'changes_requested' finché non lo riapprova il cliente)
        // Per ora manteniamo lo stato attuale o lo forziamo a 'draft' se modificato
        
        const response = await fetch("/api/update-post", {
            method: "POST",
            body: JSON.stringify({ 
                postId, 
                copyText: updates.copy_text, 
                mediaPrompt: updates.media_prompt,
                channel: updates.channel,
                postType: updates.post_type,
                mediaUrls: updates.media_urls
            }),
        })
        
        const result = await response.json()

        if (response.ok) {
            setPosts(current => current.map(p => p.id === postId ? { ...p, ...updates } : p))
        } else {
            alert("Errore salvataggio: " + result.error)
        }
    } catch (e) { alert("Errore di rete nel salvataggio") }
  }
  
  // --- CRUD SINGOLO POST ---
  const handleDeletePost = async (postId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm("Sei sicuro di voler eliminare questo post?")) return

    const { error } = await supabase
        .from('social_posts')
        .delete()
        .eq('id', postId)

    if (!error) {
        setPosts(current => current.filter(p => p.id !== postId))
    } else {
        alert("Errore eliminazione")
    }
  }

  const handleDuplicatePost = async (post: any, e: React.MouseEvent) => {
    e.stopPropagation()
    const { id, created_at, ...postData } = post
    
    const { data, error } = await supabase
        .from('social_posts')
        .insert([{
            ...postData,
            status: 'draft',
            copy_text: `${postData.copy_text} (Copia)`
        }])
        .select()
        .single()

    if (!error && data) {
        setPosts(current => [...current, data].sort((a, b) => 
            new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
        ))
    } else {
        alert("Errore duplicazione")
    }
  }

  const handleGenerateImage = async (postId: string, prompt: string) => {
    try {
        const post = posts.find(p => p.id === postId)
        const currentMedia = post?.media_urls || []

        const response = await fetch("/api/generate-image", {
            method: "POST",
            body: JSON.stringify({ postId, prompt, currentMedia }), 
        })
        const data = await response.json()
        if (data.success) {
            setPosts(current => current.map(p => p.id === postId ? { ...p, media_url: data.imageUrl, media_urls: data.mediaList } : p))
            return data.imageUrl
        } else {
            alert(data.error)
            return null
        }
    } catch (e) { 
        alert("Errore connessione")
        return null
    }
  }

  async function handleGenerateAI() {
    setGenerating(true)
    try {
      const response = await fetch("/api/generate-ped", { method: "POST", body: JSON.stringify({ pedId: params.id }) })
      const data = await response.json()
      if (data.success) {
        alert(`Generati ${data.count} post!`)
        fetchData()
      } else {
        alert("Errore generazione: " + data.error)
      }
    } catch (e) { alert("Errore server") }
    setGenerating(false)
  }

  async function handleShare() {
    try {
        const response = await fetch("/api/share-ped", { method: "POST", body: JSON.stringify({ pedId: params.id }) })
        const data = await response.json()
        if (data.success) {
            navigator.clipboard.writeText(data.link)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        }
    } catch (e) { alert("Errore server") }
  }

  // UI Utils
  const getChannelIcon = (channel: string) => {
    switch(channel?.toLowerCase()) {
      case 'instagram': return <Instagram className="h-4 w-4 text-pink-600" />
      case 'facebook': return <Facebook className="h-4 w-4 text-blue-600" />
      case 'linkedin': return <Linkedin className="h-4 w-4 text-blue-700" />
      case 'tiktok': return <Video className="h-4 w-4 text-black" />
      default: return <Share2 className="h-4 w-4 text-slate-500" />
    }
  }

  const getTypeIcon = (type: string) => {
    const t = type?.toLowerCase() || ""
    if(t.includes('video') || t.includes('reel')) return <Video className="h-3 w-3 mr-1" />
    if(t.includes('carousel')) return <Layers className="h-3 w-3 mr-1" />
    return <ImageIcon className="h-3 w-3 mr-1" />
  }

  // Helper per mostrare lo stato tradotto nella card
  const getStatusBadge = (status: string) => {
    switch(status) {
        case 'approved': return <Badge className="bg-green-500 hover:bg-green-600">Approvato</Badge>;
        case 'changes_requested': return <Badge variant="destructive">Modifiche Richieste</Badge>;
        default: return <Badge variant="outline" className="text-slate-500">Bozza</Badge>;
    }
  }

  if (loading) return <div className="h-screen flex items-center justify-center"><Loader2 className="animate-spin text-slate-400" /></div>
  if (!ped) return <div className="p-8">Piano non trovato.</div>

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      
      <input 
        type="file" 
        ref={fileInputRef} 
        className="hidden" 
        accept="image/*,video/*" 
        onChange={handleFileChange} 
      />

      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-20 shadow-sm">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => router.back()}><ArrowLeft className="h-4 w-4 mr-2" /> Indietro</Button>
          <div>
            <h1 className="text-lg font-bold">{ped.title}</h1>
            <p className="text-xs text-slate-500">{ped.clients?.name}</p>
          </div>
        </div>
        <div className="flex gap-2">
            <Button variant="outline" onClick={handleShare} className="text-slate-600">
                {copied ? <Check className="h-4 w-4 text-green-600 mr-2" /> : <Share2 className="h-4 w-4 mr-2" />}
                {copied ? "Link Copiato!" : "Condividi"}
            </Button>
            <Button className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white border-0" onClick={handleGenerateAI} disabled={generating}>
                {generating ? <span className="animate-spin mr-2">⏳</span> : <Sparkles className="h-4 w-4 mr-2" />} 
                Genera Tutto
            </Button>
        </div>
      </header>

      <main className="flex-1 p-6 overflow-auto">
        {posts.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl bg-white/50 min-h-[400px]">
             <p>Nessun post. Inizia generando una strategia.</p>
             <Button className="mt-4 bg-violet-600 text-white" onClick={handleGenerateAI}>Genera AI</Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-20">
            {posts.map(post => {
                const mainImage = Array.isArray(post.media_urls) && post.media_urls.length > 0 
                  ? post.media_urls[0] 
                  : post.media_url
                
                // Controlla se c'è un feedback per evidenziare la card
                const isRejected = post.status === 'changes_requested';
                const isApproved = post.status === 'approved';

                return (
                <Card 
                  key={post.id} 
                  className={`group hover:shadow-lg transition-all border-2 flex flex-col h-full overflow-hidden cursor-pointer ${isRejected ? 'border-red-300 bg-red-50/20' : isApproved ? 'border-green-300 bg-green-50/20' : 'border-slate-200'}`} 
                  onClick={() => openEditor(post)}
                >
                    <div className="aspect-square bg-slate-100 relative group-hover:bg-slate-200 transition-colors flex items-center justify-center overflow-hidden">
                        {mainImage ? (
                            <img src={mainImage} className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500" alt="Post visual" />
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full gap-3">
                                <Button 
                                    variant="outline" 
                                    className="h-8 text-xs gap-2"
                                    onClick={(e) => triggerUpload(post.id, e)}
                                >
                                    <UploadCloud className="h-4 w-4" /> Upload
                                </Button>
                                <span className="text-[10px] text-slate-400">- oppure -</span>
                                <div className="flex flex-col items-center gap-1 text-slate-400">
                                    <ImagePlus className="h-6 w-6" />
                                    <span className="text-[10px]">Genera AI</span>
                                </div>
                            </div>
                        )}
                        
                        <div className="absolute top-2 right-2 bg-white/90 p-1.5 rounded-full shadow-sm backdrop-blur-sm">
                            {getChannelIcon(post.channel)}
                        </div>
                        
                        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                            <Button variant="secondary" className="shadow-xl pointer-events-none">
                              <Pencil className="h-4 w-4 mr-2"/> Modifica
                            </Button>
                            <Button 
                                variant="secondary" 
                                size="icon"
                                className="shadow-xl pointer-events-auto"
                                onClick={(e) => triggerUpload(post.id, e)}
                                title="Carica immagine manuale"
                            >
                                <UploadCloud className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>

                    <CardContent className="p-4 flex-1 flex flex-col gap-2">
                        <div className="flex justify-between items-center">
                            <Badge variant="outline" className="text-[10px] flex gap-1 items-center">
                              {getTypeIcon(post.post_type)} {post.post_type}
                            </Badge>
                            {getStatusBadge(post.status)}
                        </div>

                        {/* VISUALIZZAZIONE FEEDBACK CLIENTE */}
                        {isRejected && post.client_feedback && (
                            <div className="bg-red-100 border border-red-200 p-2 rounded-md text-xs mt-1 animate-pulse">
                                <div className="flex items-center gap-1 font-bold text-red-800 mb-1">
                                    <AlertCircle className="h-3 w-3" /> Feedback Cliente:
                                </div>
                                <p className="text-red-700 italic leading-tight">"{post.client_feedback}"</p>
                            </div>
                        )}

                        <div className="flex justify-between items-center mt-1">
                            <span className="text-xs text-slate-400 flex items-center">
                              <Calendar className="h-3 w-3 mr-1"/> {post.scheduled_at}
                            </span>
                        </div>
                        
                        <p className="text-sm text-slate-700 line-clamp-3 text-ellipsis">
                          {post.copy_text || "Nessun testo..."}
                        </p>
                    </CardContent>

                    <CardFooter className="p-3 pt-0 flex flex-col gap-2">
                        <Button className="w-full bg-slate-900 text-white hover:bg-slate-800 text-xs h-8" onClick={(e) => { e.stopPropagation(); openEditor(post) }}>
                            <Edit className="h-3 w-3 mr-2" /> Modifica Post
                        </Button>
                        
                        <div className="flex gap-2 w-full">
                            <Button 
                                variant="outline" 
                                className="flex-1 h-8 text-xs text-slate-500 hover:text-blue-600"
                                onClick={(e) => handleDuplicatePost(post, e)}
                                title="Duplica"
                            >
                                <Copy className="h-3 w-3" />
                            </Button>
                            <Button 
                                variant="outline" 
                                className="flex-1 h-8 text-xs text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50"
                                onClick={(e) => handleDeletePost(post.id, e)}
                                title="Elimina"
                            >
                                <Trash2 className="h-3 w-3" />
                            </Button>
                        </div>
                    </CardFooter>
                </Card>
                )
            })}
        </div>
        )}
      </main>

      <PostEditorSheet 
        post={activePost}
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        onSave={handleSavePost}
        onGenerateImage={handleGenerateImage}
      />

    </div>
  )
}