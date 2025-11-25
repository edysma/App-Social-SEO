"use client"

import { useEffect, useState, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import { supabase } from "../../../lib/supabaseClient"
import { Button } from "../../../components/ui/button"
import { Card, CardContent, CardFooter } from "../../../components/ui/card"
import { Badge } from "../../../components/ui/badge"
import { 
  ArrowLeft, Sparkles, Share2, ImagePlus, Calendar, Instagram, Facebook, Linkedin, 
  Video, Image as ImageIcon, FileText, Loader2, Plus, Pencil, Check, Layers, UploadCloud, Edit, Copy, Trash2 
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
    if (fileInputRef.current) {
        fileInputRef.current.click()
    }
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
  
  // FIX: Questa funzione DEVE ricevere e passare channel e postType
  const handleSavePost = async (postId: string, updates: any) => {
    try {
        console.log("Salvataggio post:", postId, updates); // Debug log
        const response = await fetch("/api/update-post", {
            method: "POST",
            body: JSON.stringify({ 
                postId, 
                copyText: updates.copy_text, 
                mediaPrompt: updates.media_prompt,
                // CRUCIALE: Stiamo passando questi campi?
                channel: updates.channel,
                postType: updates.post_type,
                mediaUrls: updates.media_urls
            }),
        })
        
        const result = await response.json()

        if (response.ok) {
            setPosts(current => current.map(p => p.id === postId ? { ...p, ...updates } : p))
        } else {
            alert("Errore salvataggio API: " + result.error)
        }
    } catch (e) { alert("Errore di rete nel salvataggio") }
  }
  
  // 2. Elimina Post
  const handleDeletePost = async (postId: string, e: React.MouseEvent) => {
    e.stopPropagation() // Evita di aprire l'editor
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

  // 3. Duplica Post
  const handleDuplicatePost = async (post: any, e: React.MouseEvent) => {
    e.stopPropagation()
    
    // Clona l'oggetto rimuovendo ID e timestamp
    const { id, created_at, ...postData } = post
    
    const { data, error } = await supabase
        .from('social_posts')
        .insert([{
            ...postData,
            status: 'draft', // Resetta lo stato
            copy_text: `${postData.copy_text} (Copia)`
        }])
        .select()
        .single()

    if (!error && data) {
        // Aggiunge alla lista locale e riordina (opzionale)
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
            // Aggiorniamo la lista immagini
            setPosts(current => current.map(p => p.id === postId ? { ...p, media_urls: data.mediaList } : p))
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
      } else { alert("Errore generazione: " + data.error) }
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
                // Gestione sicura immagini (array o stringa singola)
                const mainImage = Array.isArray(post.media_urls) && post.media_urls.length > 0 
                  ? post.media_urls[0] 
                  : null
                
                return (
                <Card 
                  key={post.id} 
                  className="group hover:shadow-lg transition-all border-slate-200 flex flex-col h-full overflow-hidden cursor-pointer" 
                  onClick={() => openEditor(post)}
                >
                    {/* ANTEPRIMA MEDIA (Senza bottoni, solo visual) */}
                    <div className="aspect-square bg-slate-100 relative group-hover:bg-slate-200 transition-colors flex items-center justify-center overflow-hidden">
                        {mainImage ? (
                            <img src={mainImage} className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500" alt="Post visual" />
                        ) : (
                            <div className="flex flex-col items-center gap-2 text-slate-400">
                                <ImageIcon className="h-8 w-8 opacity-30" />
                                <span className="text-[10px] opacity-50">Nessuna immagine</span>
                            </div>
                        )}
                        
                        <div className="absolute top-2 right-2 bg-white/90 p-1.5 rounded-full shadow-sm backdrop-blur-sm">
                            {getChannelIcon(post.channel)}
                        </div>
                    </div>

                    <CardContent className="p-4 flex-1 flex flex-col gap-2">
                        <div className="flex justify-between items-center">
                            <Badge variant="outline" className="text-[10px] flex gap-1 items-center">
                              {getTypeIcon(post.post_type)} {post.post_type}
                            </Badge>
                            <span className="text-xs text-slate-400 flex items-center">
                              <Calendar className="h-3 w-3 mr-1"/> {post.scheduled_at}
                            </span>
                        </div>
                        <p className="text-sm text-slate-700 line-clamp-3 text-ellipsis">
                          {post.copy_text || "Nessun testo..."}
                        </p>
                    </CardContent>

                    {/* SEZIONE AZIONI */}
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