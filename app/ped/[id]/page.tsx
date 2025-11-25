"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { supabase } from "../../../lib/supabaseClient"
import { Button } from "../../../components/ui/button"
import { Card, CardContent, CardFooter } from "../../../components/ui/card"
import { Badge } from "../../../components/ui/badge"
import { Textarea } from "../../../components/ui/textarea" 
import { ArrowLeft, Sparkles, Share2, ImagePlus, Calendar, Instagram, Facebook, Linkedin, Video, Image as ImageIcon, FileText, Loader2, Plus, Pencil, Check, Layers } from "lucide-react"
import { PostEditorSheet } from "../../../components/PostEditorSheet"

export default function PEDEditor() {
  const params = useParams()
  const router = useRouter()
  const [ped, setPed] = useState<any>(null)
  const [posts, setPosts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [copied, setCopied] = useState(false)
  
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

  // Apri Editor Laterale
  const openEditor = (post: any) => {
    setActivePost(post)
    setIsEditorOpen(true)
  }

  // Callback salvataggio
  const handleSavePost = async (postId: string, updates: any) => {
    try {
        const response = await fetch("/api/update-post", {
            method: "POST",
            body: JSON.stringify({ postId, copyText: updates.copy_text, mediaPrompt: updates.media_prompt }),
        })
        if (response.ok) {
            setPosts(current => current.map(p => p.id === postId ? { ...p, ...updates } : p))
        }
    } catch (e) { alert("Errore salvataggio") }
  }

  // Callback generazione immagine
  const handleGenerateImage = async (postId: string, prompt: string) => {
    try {
        const response = await fetch("/api/generate-image", {
            method: "POST",
            body: JSON.stringify({ postId, prompt }), 
        })
        const data = await response.json()
        if (data.success) {
            const newUrl = data.imageUrl
            // Aggiorniamo sia il campo singolo che l'array per compatibilità
            setPosts(current => current.map(p => p.id === postId ? { ...p, media_url: newUrl, media_urls: [newUrl] } : p))
            return newUrl
        } else {
            alert(data.error)
            return null
        }
    } catch (e) { 
        alert("Errore connessione")
        return null
    }
  }

  // Generazione Massiva
  async function handleGenerateAI() {
    setGenerating(true)
    try {
      const response = await fetch("/api/generate-ped", { method: "POST", body: JSON.stringify({ pedId: params.id }) })
      const data = await response.json()
      if (data.success) {
        alert(`Generati ${data.count} post!`)
        fetchData()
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
    switch(type?.toLowerCase()) {
      case 'video': return <Video className="h-3 w-3 mr-1" />
      case 'image': return <ImageIcon className="h-3 w-3 mr-1" />
      case 'carousel': return <Layers className="h-3 w-3 mr-1" />
      default: return <FileText className="h-3 w-3 mr-1" />
    }
  }

  if (loading) return <div className="h-screen flex items-center justify-center"><Loader2 className="animate-spin text-slate-400" /></div>
  if (!ped) return <div className="p-8">Piano non trovato.</div>

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-20 shadow-sm">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => router.back()}><ArrowLeft className="h-4 w-4 mr-2" /> Indietro</Button>
          <div><h1 className="text-lg font-bold">{ped.title}</h1><p className="text-xs text-slate-500">{ped.clients?.name}</p></div>
        </div>
        <div className="flex gap-2">
            <Button variant="outline" onClick={handleShare} className="text-slate-600">
                {copied ? <Check className="h-4 w-4 text-green-600 mr-2" /> : <Share2 className="h-4 w-4 mr-2" />}
                {copied ? "Link Copiato!" : "Condividi"}
            </Button>
            <Button className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white border-0" onClick={handleGenerateAI} disabled={generating}>
                {generating ? <span className="animate-spin mr-2">⏳</span> : <Sparkles className="h-4 w-4 mr-2" />} Genera Tutto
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
                const mainImage = Array.isArray(post.media_urls) && post.media_urls.length > 0 ? post.media_urls[0] : post.media_url
                
                return (
                <Card key={post.id} className="group hover:shadow-lg transition-all border-slate-200 flex flex-col h-full overflow-hidden cursor-pointer" onClick={() => openEditor(post)}>
                    <div className="aspect-square bg-slate-100 relative group-hover:bg-slate-200 transition-colors flex items-center justify-center overflow-hidden">
                        {mainImage ? (
                            <img src={mainImage} className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500" />
                        ) : (
                            <div className="flex flex-col items-center gap-2 text-slate-400">
                                <ImagePlus className="h-8 w-8" />
                                <span className="text-xs">Da generare</span>
                            </div>
                        )}
                        <div className="absolute top-2 right-2 bg-white/90 p-1.5 rounded-full shadow-sm backdrop-blur-sm">
                            {getChannelIcon(post.channel)}
                        </div>
                        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Button variant="secondary" className="shadow-xl"><Pencil className="h-4 w-4 mr-2"/> Modifica</Button>
                        </div>
                    </div>

                    <CardContent className="p-4 flex-1 flex flex-col gap-2">
                        <div className="flex justify-between items-center">
                            <Badge variant="outline" className="text-[10px]">{post.post_type}</Badge>
                            <span className="text-xs text-slate-400 flex items-center"><Calendar className="h-3 w-3 mr-1"/> {post.scheduled_at}</span>
                        </div>
                        <p className="text-sm text-slate-700 line-clamp-4">{post.copy_text}</p>
                    </CardContent>
                </Card>
                )
            })}
        </div>
        )}
      </main>
          
      {/* EDITOR LATERALE */}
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