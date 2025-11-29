"use client"

import { useEffect, useState, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import { supabase } from "@/lib/supabaseClient"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  ArrowLeft, Sparkles, Share2, ImagePlus, Calendar, Instagram, Facebook, Linkedin, 
  Video, Image as ImageIcon, Layers, UploadCloud, Edit, Copy, Trash2, AlertCircle, Check,
  LayoutGrid, CalendarDays, Loader2, Download, Plus
} from "lucide-react"
import { PostEditorSheet } from "@/components/PostEditorSheet"
import { PEDCalendar } from "@/components/PEDCalendar"
import JSZip from "jszip"
import { saveAs } from "file-saver"

export default function PEDEditor() {
  const params = useParams()
  const router = useRouter()
  const [ped, setPed] = useState<any>(null)
  const [posts, setPosts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [copied, setCopied] = useState(false)
  
  const [viewMode, setViewMode] = useState<'grid' | 'calendar'>('grid')

  const [uploadingId, setUploadingId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [activePost, setActivePost] = useState<any | null>(null)
  const [isEditorOpen, setIsEditorOpen] = useState(false)

  useEffect(() => { fetchData() }, [params.id])

  async function fetchData() {
    if (!params.id) return
    const { data: pedData, error: pedError } = await supabase
      .from('peds')
      .select('*, clients(name)').eq('id', params.id).single()

    if (pedError) { return }
    setPed(pedData)

    const { data: postData } = await supabase
      .from('social_posts').select('*').eq('ped_id', params.id).order('scheduled_at', { ascending: true })

    setPosts(postData || [])
    setLoading(false)
  }

  // --- LOGICA AGGIUNTA POST ---
  const handleAddPost = async (dateStr?: string) => {
      // Se non viene passata una data (tasto Header), usiamo domani mattina alle 10:00
      let targetDate = new Date();
      if (dateStr) {
          targetDate = new Date(dateStr);
      } else {
          targetDate.setDate(targetDate.getDate() + 1);
          targetDate.setHours(10, 0, 0, 0);
      }

      const { data: newPost, error } = await supabase.from('social_posts').insert([{
          ped_id: params.id,
          channel: 'instagram', // Default
          post_type: 'feed',
          scheduled_at: targetDate.toISOString(),
          copy_text: "",
          status: 'draft'
      }]).select().single()

      if (error) {
          alert("Errore creazione post: " + error.message)
      } else {
          // Aggiornamento locale ottimistico e apertura editor immediata
          setPosts(current => [...current, newPost].sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()))
          setActivePost(newPost)
          setIsEditorOpen(true)
      }
  }

  // --- ALTRE FUNZIONI (Download, Date, Upload, AI, ecc.) ---
  const handleSmartDownload = async () => {
      setDownloading(true); const zip = new JSZip(); const headers = ["Data", "Canale", "Formato", "Copy", "Prompt Media", "Status", "Note"]; const csvRows = [headers.join(",")]; const mediaFolder = zip.folder("media");
      for (let i = 0; i < posts.length; i++) {
          const post = posts[i]; const postIndex = i + 1; const cleanCopy = `"${(post.copy_text || "").replace(/"/g, '""')}"`; const cleanPrompt = `"${(post.media_prompt || "").replace(/"/g, '""')}"`;
          csvRows.push([post.scheduled_at || "Data da definire", post.channel, post.post_type, cleanCopy, cleanPrompt, post.status, `"${(post.client_feedback || "").replace(/"/g, '""')}"`].join(","));
          const mediaUrls = Array.isArray(post.media_urls) && post.media_urls.length > 0 ? post.media_urls : (post.media_url ? [post.media_url] : []);
          if (mediaUrls.length > 0 && mediaFolder) {
              const postFolder = mediaFolder.folder(`post_${postIndex}_${post.channel}`);
              for (let j = 0; j < mediaUrls.length; j++) {
                  const url = mediaUrls[j];
                  try { const response = await fetch(url); const blob = await response.blob(); const ext = url.includes('.mp4') ? 'mp4' : 'png'; const fileName = `media_${j + 1}.${ext}`; postFolder?.file(fileName, blob); } catch (e) { }
              }
          }
      }
      zip.file(`${ped.clients.name}_PianoEditoriale.csv`, csvRows.join("\n"));
      try { const content = await zip.generateAsync({ type: "blob" }); saveAs(content, `${ped.clients.name}_PED_Export.zip`); } catch (e) { alert("Errore creazione ZIP"); } setDownloading(false);
  }

  const handlePostDateUpdate = async (postId: string, newDate: string) => {
      setPosts(current => current.map(p => p.id === postId ? { ...p, scheduled_at: newDate } : p))
      const { error } = await supabase.from('social_posts').update({ scheduled_at: newDate }).eq('id', postId)
      if (error) { alert("Errore: " + error.message); fetchData() }
  }

  const handleHolidayClick = (date: string, name: string) => {
      if(confirm(`Vuoi creare un post per ${name}?`)) {
          handleAddPost(date); // Riusa la funzione di creazione passando la data dell'evento
      }
  }

  const triggerUpload = (postId: string, e: React.MouseEvent) => { e.stopPropagation(); setUploadingId(postId); setTimeout(() => { if (fileInputRef.current) fileInputRef.current.click() }, 0) }
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; const postId = uploadingId; if (!file || !postId) return
    try {
        const fileName = `upload_${postId}_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '')}`; const { error: uploadError } = await supabase.storage.from('generated-media').upload(fileName, file); if (uploadError) throw uploadError
        const { data: publicUrlData } = supabase.storage.from('generated-media').getPublicUrl(fileName); const newUrl = publicUrlData.publicUrl
        const post = posts.find(p => p.id === postId); const currentUrls = Array.isArray(post?.media_urls) ? post.media_urls : []; const updatedUrls = [newUrl, ...currentUrls]
        await supabase.from('social_posts').update({ media_urls: updatedUrls }).eq('id', postId); setPosts(current => current.map(p => p.id === postId ? { ...p, media_url: newUrl, media_urls: updatedUrls } : p))
    } catch (e: any) { alert("Errore: " + e.message) } finally { setUploadingId(null); if (fileInputRef.current) fileInputRef.current.value = "" }
  }

  const openEditor = (post: any) => { setActivePost(post); setIsEditorOpen(true) }
  const handleSavePost = async (postId: string, updates: any) => { try { const r = await fetch("/api/update-post", { method: "POST", body: JSON.stringify({ postId, ...updates }) }); if (r.ok) { setPosts(current => current.map(p => p.id === postId ? { ...p, ...updates } : p)) } } catch (e) {} }
  const handleGenerateImage = async (postId: string, prompt: string) => { try { const post = posts.find(p => p.id === postId); const r = await fetch("/api/generate-image", { method: "POST", body: JSON.stringify({ postId, prompt, postType: post?.post_type }) }); const d = await r.json(); if (d.success) { setPosts(c => c.map(p => p.id === postId ? { ...p, media_url: d.imageUrl, media_urls: d.mediaList } : p)); return d.imageUrl } } catch (e) { return null } }
  const handleGenerateVideo = async (postId: string, prompt: string, imageUrl?: string) => { try { const r = await fetch("/api/generate-video", { method: "POST", body: JSON.stringify({ postId, prompt, imageUrl }) }); const d = await r.json(); if (d.success) { setPosts(c => c.map(p => p.id === postId ? { ...p, media_urls: d.mediaList, post_type: 'Video' } : p)); return d.videoUrl } } catch (e) { return null } }
  const handleGenerateAI = async () => { setGenerating(true); try { const r = await fetch("/api/generate-ped", { method: "POST", body: JSON.stringify({ pedId: params.id }) }); const d = await r.json(); if (d.success) { alert(`Generati ${d.count} post!`); fetchData() } } catch (e) {} setGenerating(false) }
  const handleShare = async () => { try { const r = await fetch("/api/share-ped", { method: "POST", body: JSON.stringify({ pedId: params.id }) }); const d = await r.json(); if (d.success) { navigator.clipboard.writeText(d.link); setCopied(true); setTimeout(() => setCopied(false), 2000) } } catch (e) {} }
  const handleDeletePost = async (postId: string, e: React.MouseEvent) => { e.stopPropagation(); if (!confirm("Eliminare?")) return; const { error } = await supabase.from('social_posts').delete().eq('id', postId); if (!error) setPosts(c => c.filter(p => p.id !== postId)) }
  const handleDuplicatePost = async (post: any, e: React.MouseEvent) => { e.stopPropagation(); const { id, created_at, ...postData } = post; const { data } = await supabase.from('social_posts').insert([{ ...postData, status: 'draft', copy_text: `${postData.copy_text} (Copia)` }]).select().single(); if (data) setPosts(c => [...c, data].sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())) }

  const getChannelIcon = (c: string) => { if(c?.includes('insta')) return <Instagram className="h-4 w-4 text-pink-600"/>; if(c?.includes('face')) return <Facebook className="h-4 w-4 text-blue-600"/>; if(c?.includes('link')) return <Linkedin className="h-4 w-4 text-blue-700"/>; return <Share2 className="h-4 w-4 text-slate-500"/> }
  const getTypeIcon = (t: string) => <ImageIcon className="h-3 w-3 mr-1" />
  const getStatusBadge = (s: string) => <Badge variant="outline">{s}</Badge>

  if (loading) return <div className="h-screen flex items-center justify-center"><Loader2 className="animate-spin text-slate-400" /></div>
  if (!ped) return <div className="p-8">Piano non trovato.</div>

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <input type="file" ref={fileInputRef} className="hidden" accept="image/*,video/*" onChange={handleFileChange} />

      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-20 shadow-sm">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => router.push("/")}><ArrowLeft className="h-4 w-4 mr-2" /> Torna all'Hub</Button>
          <div>
            <h1 className="text-lg font-bold">{ped.title}</h1>
            <p className="text-xs text-slate-500">{ped.clients?.name}</p>
          </div>
        </div>
        <div className="flex gap-2 items-center">
            <div className="bg-slate-100 p-1 rounded-md flex border border-slate-200 mr-2">
                <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded transition-all ${viewMode === 'grid' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-900'}`}><LayoutGrid className="h-4 w-4" /></button>
                <button onClick={() => setViewMode('calendar')} className={`p-1.5 rounded transition-all ${viewMode === 'calendar' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-900'}`}><CalendarDays className="h-4 w-4" /></button>
            </div>

            {/* NUOVO TASTO: AGGIUNGI POST */}
            <Button onClick={() => handleAddPost()} className="bg-violet-600 hover:bg-violet-700 text-white border-0">
                <Plus className="h-4 w-4 mr-2" /> Nuovo Post
            </Button>

            <Button variant="outline" onClick={handleSmartDownload} disabled={downloading} className="border-slate-300 text-slate-700">
                {downloading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
                {downloading ? "Comprimo..." : "Download ZIP"}
            </Button>

            <Button variant="outline" onClick={handleShare} className="text-slate-600">
                {copied ? <Check className="h-4 w-4 text-green-600 mr-2" /> : <Share2 className="h-4 w-4 mr-2" />} 
                {copied ? "Link Copiato" : "Condividi con il cliente"}
            </Button>
        </div>
      </header>

      <main className="flex-1 p-6 overflow-auto">
        {posts.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl bg-white/50 min-h-[400px]">
             <p>Nessun post. Inizia generando una strategia o creane uno manuale.</p>
             <div className="flex gap-4 mt-4">
                 <Button onClick={() => handleAddPost()} variant="outline"><Plus className="mr-2 h-4 w-4"/> Crea Manuale</Button>
                 <Button className="bg-violet-600 text-white" onClick={handleGenerateAI}>Genera con AI</Button>
             </div>
          </div>
        ) : (
          <>
            {viewMode === 'grid' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-20">
                    {posts.map(post => {
                        const mainImage = Array.isArray(post.media_urls) && post.media_urls.length > 0 ? post.media_urls[0] : post.media_url
                        const isRejected = post.status === 'changes_requested';
                        const isApproved = post.status === 'approved';

                        return (
                        <Card key={post.id} className={`group hover:shadow-lg transition-all border-2 flex flex-col h-full overflow-hidden cursor-pointer ${isRejected ? 'border-red-300 bg-red-50/20' : isApproved ? 'border-green-300 bg-green-50/20' : 'border-slate-200'}`} onClick={() => openEditor(post)}>
                            <div className="aspect-square bg-slate-100 relative group-hover:bg-slate-200 transition-colors flex items-center justify-center overflow-hidden">
                                {mainImage ? (
                                    mainImage.endsWith('.mp4') || post.post_type === 'Video' ? (
                                        <div className="w-full h-full flex items-center justify-center bg-black relative">
                                            <video src={mainImage} className="w-full h-full object-cover" />
                                            <div className="absolute inset-0 flex items-center justify-center"><div className="bg-white/20 rounded-full p-2"><Video className="h-8 w-8 text-white" /></div></div>
                                        </div>
                                    ) : (
                                        <img src={mainImage} className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500" alt="Visual" />
                                    )
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-full gap-3">
                                        <Button variant="outline" className="h-8 text-xs gap-2" onClick={(e) => triggerUpload(post.id, e)}><UploadCloud className="h-4 w-4" /> Upload</Button>
                                    </div>
                                )}
                                <div className="absolute top-2 right-2 bg-white/90 p-1.5 rounded-full shadow-sm backdrop-blur-sm">{getChannelIcon(post.channel)}</div>
                                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                    <Button variant="secondary" className="shadow-xl pointer-events-none"><Edit className="h-4 w-4 mr-2"/> Modifica</Button>
                                </div>
                            </div>
                            <CardContent className="p-4 flex-1 flex flex-col gap-2">
                                <div className="flex justify-between items-center">
                                    <Badge variant="outline" className="text-[10px] flex gap-1 items-center">{getTypeIcon(post.post_type)} {post.post_type}</Badge>
                                    {getStatusBadge(post.status)}
                                </div>
                                {isRejected && post.client_feedback && (
                                    <div className="bg-red-100 border border-red-200 p-2 rounded-md text-xs mt-1 animate-pulse">
                                        <div className="flex items-center gap-1 font-bold text-red-800 mb-1"><AlertCircle className="h-3 w-3" /> Feedback Cliente:</div>
                                        <p className="text-red-700 italic leading-tight">"{post.client_feedback}"</p>
                                    </div>
                                )}
                                <div className="flex justify-between items-center mt-1"><span className="text-xs text-slate-400 flex items-center"><Calendar className="h-3 w-3 mr-1"/> {post.scheduled_at ? new Date(post.scheduled_at).toLocaleDateString() : 'N/D'}</span></div>
                                <p className="text-sm text-slate-700 line-clamp-3 text-ellipsis">{post.copy_text || "Nessun testo..."}</p>
                            </CardContent>
                            <CardFooter className="p-3 pt-0 flex flex-col gap-2">
                                <Button className="w-full bg-slate-900 text-white hover:bg-slate-800 text-xs h-8" onClick={(e) => { e.stopPropagation(); openEditor(post) }}><Edit className="h-3 w-3 mr-2" /> Modifica Post</Button>
                                <div className="flex gap-2 w-full">
                                    <Button variant="outline" className="flex-1 h-8 text-xs text-slate-500 hover:text-blue-600" onClick={(e) => handleDuplicatePost(post, e)} title="Duplica"><Copy className="h-3 w-3" /></Button>
                                    <Button variant="outline" className="flex-1 h-8 text-xs text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50" onClick={(e) => handleDeletePost(post.id, e)} title="Elimina"><Trash2 className="h-3 w-3" /></Button>
                                </div>
                            </CardFooter>
                        </Card>
                    )})}
                </div>
            ) : (
                <div className="h-full min-h-[800px]">
                    <PEDCalendar 
                        posts={posts} 
                        onPostClick={openEditor} 
                        onDateChange={handlePostDateUpdate}
                        onHolidayClick={handleHolidayClick}
                        onAddPost={handleAddPost} // NUOVA PROP
                    />
                </div>
            )}
          </>
        )}
      </main>

      <PostEditorSheet 
        post={activePost}
        clientId={ped.client_id}
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        onSave={handleSavePost}
        onGenerateImage={handleGenerateImage}
        onGenerateVideo={handleGenerateVideo}
      />
    </div>
  )
}