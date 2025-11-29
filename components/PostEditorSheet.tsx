"use client"

import { useState, useEffect, useRef } from "react"
import { supabase } from "@/lib/supabaseClient"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog" 
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Send, Sparkles, Instagram, Facebook, Linkedin, Video, Plus, Trash2, Image as ImageIcon, Paperclip, X, CalendarClock, AlertTriangle, StickyNote, Box, Wand2, Hash, History, UploadCloud, Library, FileVideo, Loader2 } from "lucide-react"

// LIMITI UPLOAD (in Bytes)
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

// CONFIGURAZIONE CANALI
const CHANNEL_CONFIG: any = {
  instagram: {
    label: "Instagram",
    icon: <Instagram className="h-4 w-4 text-pink-600" />,
    formats: [{ id: 'feed', label: 'Feed (1:1)', ratio: 'aspect-square' }, { id: 'story', label: 'Story (9:16)', ratio: 'aspect-[9/16]' }, { id: 'reel', label: 'Reel (9:16)', ratio: 'aspect-[9/16]' }, { id: 'carousel', label: 'Carosello (1:1)', ratio: 'aspect-square' }]
  },
  facebook: {
    label: "Facebook",
    icon: <Facebook className="h-4 w-4 text-blue-600" />,
    formats: [{ id: 'feed', label: 'Feed (Landscape)', ratio: 'aspect-video' }, { id: 'square', label: 'Feed (Square)', ratio: 'aspect-square' }]
  },
  linkedin: {
    label: "LinkedIn",
    icon: <Linkedin className="h-4 w-4 text-blue-700" />,
    formats: [{ id: 'post', label: 'Post (Quadrato)', ratio: 'aspect-square' }, { id: 'article', label: 'Link (Landscape)', ratio: 'aspect-video' }]
  },
  tiktok: {
    label: "TikTok",
    icon: <Video className="h-4 w-4 text-black" />,
    formats: [{ id: 'video', label: 'Video (9:16)', ratio: 'aspect-[9/16]' }]
  }
}

interface PostEditorSheetProps {
  post: any | null
  clientId?: string
  isOpen: boolean
  onClose: () => void
  onSave: (postId: string, updates: any) => Promise<void>
  onGenerateImage: (postId: string, prompt: string) => Promise<string | null>
  onGenerateVideo?: (postId: string, prompt: string, imageUrl?: string) => Promise<string | null>
}

export function PostEditorSheet({ post, clientId, isOpen, onClose, onSave, onGenerateImage, onGenerateVideo }: PostEditorSheetProps) {
  // Stati Base
  const [messages, setMessages] = useState<any[]>([])
  const [input, setInput] = useState("")
  const [loadingChat, setLoadingChat] = useState(false)
  const [generatingImg, setGeneratingImg] = useState(false)
  const [generatingTags, setGeneratingTags] = useState(false)
  const [saving, setSaving] = useState(false)

  // Stato Upload & Libreria
  const [uploading, setUploading] = useState(false)
  const [uploadProgressText, setUploadProgressText] = useState("")
  const [isLibraryOpen, setIsLibraryOpen] = useState(false)
  const [libraryAssets, setLibraryAssets] = useState<{brand: any[], recent: any[]}>({brand: [], recent: []})
  const [loadingLibrary, setLoadingLibrary] = useState(false)

  // Stati Dati Post
  const [localCopy, setLocalCopy] = useState("")
  const [localPrompt, setLocalPrompt] = useState("")
  const [localDate, setLocalDate] = useState("")
  const [localMediaUrls, setLocalMediaUrls] = useState<string[]>([])
  const [localHashtags, setLocalHashtags] = useState<string[]>([])
  const [currentSlide, setCurrentSlide] = useState(0) 
  const [internalNotes, setInternalNotes] = useState("")
  
  // Config
  const [selectedChannel, setSelectedChannel] = useState("instagram")
  const [selectedFormat, setSelectedFormat] = useState("feed")
  const [leftTab, setLeftTab] = useState("ai")
  const [previewMode, setPreviewMode] = useState(false)
  const [brandAssets, setBrandAssets] = useState<any[]>([]) // Per la tab laterale
  
  // Dialogs
  const [showFormatWarning, setShowFormatWarning] = useState(false)
  const [pendingChange, setPendingChange] = useState<{ type: 'channel' | 'format', value: string } | null>(null)

  const [chatImage, setChatImage] = useState<string | null>(null)

  const chatFileInputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const uploadInputRef = useRef<HTMLInputElement>(null)

  // --- INIT EFFECT ---
  useEffect(() => {
    if (post) {
      setLocalCopy(post.copy_text || "")
      setLocalPrompt(post.media_prompt || "")
      setInternalNotes(post.internal_notes || "")
      setLocalHashtags(post.hashtags || [])
      
      if (post.scheduled_at) {
          try {
            const d = new Date(post.scheduled_at);
            const localIso = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
            setLocalDate(localIso);
          } catch (e) { setLocalDate("") }
      } else { setLocalDate("") }

      const imgs = Array.isArray(post.media_urls) && post.media_urls.length > 0 ? post.media_urls : (post.media_url ? [post.media_url] : [])
      setLocalMediaUrls(imgs.length > 0 ? imgs : [""])
      setCurrentSlide(0)
      
      const channel = post.channel?.toLowerCase() || "instagram"
      const validChannel = CHANNEL_CONFIG[channel] ? channel : "instagram"
      setSelectedChannel(validChannel)
      setSelectedFormat(post.post_type?.toLowerCase() || CHANNEL_CONFIG[validChannel].formats[0].id)
      
      setMessages([{ role: 'model', content: `Sto modificando il post per ${CHANNEL_CONFIG[validChannel].label}. Come posso aiutarti?` }])
      
      // Caricamento asset laterali
      if (clientId) {
          supabase.from('brand_assets').select('*').eq('client_id', clientId).then(({data}) => { if(data) setBrandAssets(data); })
      }
    }
  }, [post, clientId])

  useEffect(() => { scrollRef.current?.scrollIntoView({ behavior: "smooth" }) }, [messages])

  // --- LIBRERIA MEDIA ---
  const openMediaLibrary = async () => {
      setIsLibraryOpen(true);
      setLoadingLibrary(true);
      
      try {
          // 1. Carica Brand Assets
          const { data: brandData } = await supabase
              .from('brand_assets')
              .select('*')
              .eq('client_id', clientId)
              .order('created_at', { ascending: false });

          // 2. Carica Recenti (distinct media urls dagli ultimi 50 post)
          // Nota: questa è una query semplificata. In produzione si potrebbe avere una tabella media separata.
          const { data: recentPosts } = await supabase
              .from('social_posts')
              .select('media_urls')
              .eq('ped_id', post.ped_id) // Solo dallo stesso PED per coerenza, o rimuovi per globali
              .order('created_at', { ascending: false })
              .limit(50);
          
          const recentUrls = new Set<string>();
          recentPosts?.forEach(p => {
              if(Array.isArray(p.media_urls)) p.media_urls.forEach((u: string) => recentUrls.add(u));
          });

          setLibraryAssets({
              brand: brandData || [],
              recent: Array.from(recentUrls).map(url => ({ url, type: url.endsWith('.mp4') ? 'video' : 'image' }))
          });

      } catch (e) { alert("Errore caricamento libreria"); }
      setLoadingLibrary(false);
  }

  const selectFromLibrary = (url: string) => {
      const newUrls = [...localMediaUrls];
      if (!newUrls[currentSlide] || newUrls[currentSlide] === "") {
          newUrls[currentSlide] = url;
      } else {
          newUrls.push(url);
          setCurrentSlide(newUrls.length - 1);
      }
      setLocalMediaUrls(newUrls);
      setIsLibraryOpen(false);
  }

  // --- UPLOAD MANUALE CON PROGRESSO ---
  const handleUploadClick = () => uploadInputRef.current?.click()
  
  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // CHECK DIMENSIONE
    if (file.size > MAX_FILE_SIZE) {
        alert(`File troppo grande! Il limite è ${MAX_FILE_SIZE / (1024*1024)}MB.`);
        return;
    }

    try {
      setUploading(true);
      setUploadProgressText(`Caricamento ${(file.size / (1024*1024)).toFixed(1)} MB...`);
      
      const fileName = `manual_upload_${post.id}_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '')}`;
      const { error: uploadError } = await supabase.storage.from('generated-media').upload(fileName, file);
      
      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage.from('generated-media').getPublicUrl(fileName);
      const newUrl = publicUrlData.publicUrl;

      const newUrls = [...localMediaUrls];
      if (!newUrls[currentSlide] || newUrls[currentSlide] === "") {
          newUrls[currentSlide] = newUrl;
      } else {
          newUrls.push(newUrl);
          setCurrentSlide(newUrls.length - 1);
      }
      setLocalMediaUrls(newUrls);

    } catch (error: any) {
      alert("Errore Upload: " + error.message);
    } finally {
      setUploading(false);
      setUploadProgressText("");
      if (uploadInputRef.current) uploadInputRef.current.value = "";
    }
  }

  // --- HELPER & ACTIONS ---
  const executeChannelChange = (c: string) => { setSelectedChannel(c); setSelectedFormat(CHANNEL_CONFIG[c].formats[0].id) }
  const confirmChange = () => {
      if (pendingChange?.type === 'channel') executeChannelChange(pendingChange.value)
      if (pendingChange?.type === 'format') setSelectedFormat(pendingChange.value)
      setShowFormatWarning(false); setPendingChange(null)
  }
  const handleMagicResize = () => { setShowFormatWarning(false); setPendingChange(null); alert("Magic Resize: Ho adattato il formato (Simulato)."); }
  const requestChannelChange = (newChannel: string) => { const hasMedia = localMediaUrls.some(u => u && u.length > 0); if (hasMedia) { setPendingChange({ type: 'channel', value: newChannel }); setShowFormatWarning(true) } else { executeChannelChange(newChannel) } }
  const requestFormatChange = (newFormat: string) => { const hasMedia = localMediaUrls.some(u => u && u.length > 0); if (hasMedia) { setPendingChange({ type: 'format', value: newFormat }); setShowFormatWarning(true) } else { setSelectedFormat(newFormat) } }
  
  async function handleSave() {
    setSaving(true)
    const urlsToSave = localMediaUrls.filter(u => u !== "")
    let isoDate = null;
    if (localDate) isoDate = new Date(localDate).toISOString();
    await onSave(post.id, { 
        copy_text: localCopy, media_prompt: localPrompt, internal_notes: internalNotes, hashtags: localHashtags,
        channel: selectedChannel, post_type: selectedFormat, scheduled_at: isoDate, media_urls: urlsToSave.length > 0 ? urlsToSave : null
    })
    setSaving(false); onClose()
  }

  const handleGenerateHashtags = async () => {
      if(!localCopy) return; setGeneratingTags(true);
      try { const res = await fetch("/api/generate-hashtags", { method: "POST", body: JSON.stringify({ copyText: localCopy, channel: selectedChannel }) });
          const data = await res.json(); if(data.hashtags) { const tags = data.hashtags.split(' ').filter((t: string) => t.startsWith('#')); setLocalHashtags(tags); }
      } catch(e) { alert("Errore hashtag") } setGeneratingTags(false);
  }
  const handleRestoreVersion = (historyEntry: any) => {
      if(!confirm("Ripristinare versione?")) return;
      setLocalCopy(historyEntry.copy_text || ""); setLocalPrompt(historyEntry.media_prompt || "");
      if (historyEntry.media_urls) setLocalMediaUrls(historyEntry.media_urls); else if (historyEntry.media_url) setLocalMediaUrls([historyEntry.media_url]); else setLocalMediaUrls([]);
      if (historyEntry.post_type) setSelectedFormat(historyEntry.post_type); if (historyEntry.channel) setSelectedChannel(historyEntry.channel); setCurrentSlide(0);
  }
  const handleRemix = async (targetChannel: string) => {
      setLoadingChat(true); const prompt = `Adatta questo copy per ${targetChannel}: "${localCopy}"`; setMessages(p => [...p, {role: 'user', content: `🪄 Remix per ${targetChannel}`}]);
      try { const r = await fetch("/api/post-editor-chat", { method: "POST", body: JSON.stringify({ messages: [{role:'user', content: prompt}], currentPost: { ...post, channel: targetChannel } }) }); const d = await r.json(); if (d.updates?.copy_text) { setLocalCopy(d.updates.copy_text); setMessages(p => [...p, { role: 'model', content: `Fatto!` }]); executeChannelChange(targetChannel); } } catch (e) {} finally { setLoadingChat(false) }
  }

  // Assets & Media
  const useAsset = (url: string) => { const newUrls = [...localMediaUrls]; newUrls[currentSlide] = url; setLocalMediaUrls(newUrls) }
  const addSlide = () => { setLocalMediaUrls(prev => [...prev, ""]); setCurrentSlide(localMediaUrls.length) }
  const handleDeleteImage = (e: any, index: number) => { e.stopPropagation(); if (localMediaUrls.length <= 1) setLocalMediaUrls([""]); else { const u = localMediaUrls.filter((_, i) => i !== index); setLocalMediaUrls(u); if (currentSlide >= u.length) setCurrentSlide(u.length - 1) } }
  const handleDragStart = (e: any, index: number) => e.dataTransfer.setData("imgIdx", index.toString())
  const handleDragOver = (e: any) => e.preventDefault() 
  const handleDrop = (e: any, dropIndex: number) => { e.preventDefault(); const dragIndex = parseInt(e.dataTransfer.getData("imgIdx")); if (dragIndex === dropIndex) return; const u = [...localMediaUrls]; const [m] = u.splice(dragIndex, 1); u.splice(dropIndex, 0, m); setLocalMediaUrls(u); if (currentSlide === dragIndex) setCurrentSlide(dropIndex); }

  // Chat
  const handleChatFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onloadend = () => setChatImage(reader.result as string); reader.readAsDataURL(file); e.target.value = "" }
  async function handleSend() { if (!input.trim()) return; const userMsg = { role: 'user', content: input }; setMessages(p => [...p, userMsg]); setInput(""); setLoadingChat(true); try { const r = await fetch("/api/post-editor-chat", { method: "POST", body: JSON.stringify({ messages: [...messages, userMsg], currentPost: { ...post, copy_text: localCopy, media_prompt: localPrompt } }) }); const d = await r.json(); if (d.reply) setMessages(p => [...p, { role: 'model', content: d.reply }]); if (d.updates) { if (d.updates.copy_text) setLocalCopy(d.updates.copy_text); if (d.updates.media_prompt) setLocalPrompt(d.updates.media_prompt) } } catch (e) {} finally { setLoadingChat(false) } }

  if (!post) return null
  const currentConfig = CHANNEL_CONFIG[selectedChannel]
  const currentFormat = currentConfig.formats.find((f: any) => f.id === selectedFormat) || currentConfig.formats[0]
  const currentMediaUrl = localMediaUrls[currentSlide] || ""
  const isVideo = currentMediaUrl.endsWith('.mp4') || post.post_type?.toLowerCase().includes('video');

  return (
    <>
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-[1200px] p-0 flex flex-row h-full overflow-hidden gap-0" side="right">
        <div className="sr-only"><SheetTitle>Editor</SheetTitle><SheetDescription>Edit</SheetDescription></div>
        
        {/* LEFT COLUMN */}
        <div className="w-[30%] flex flex-col border-r bg-slate-50 h-full">
            <Tabs value={leftTab} onValueChange={setLeftTab} className="h-full flex flex-col">
                <div className="px-4 pt-3 pb-0 border-b bg-white">
                    <TabsList className="w-full grid grid-cols-3">
                        <TabsTrigger value="ai" className="text-xs"><Sparkles className="h-3 w-3 mr-2"/> AI</TabsTrigger>
                        <TabsTrigger value="notes" className="text-xs"><StickyNote className="h-3 w-3 mr-2"/> Note</TabsTrigger>
                        <TabsTrigger value="assets" className="text-xs"><Box className="h-3 w-3 mr-2"/> Asset</TabsTrigger>
                    </TabsList>
                </div>
                <TabsContent value="ai" className="flex-1 flex flex-col overflow-hidden m-0 data-[state=inactive]:hidden">
                    <ScrollArea className="flex-1 p-4">
                        <div className="space-y-4 pb-4">{messages.map((m, i) => (<div key={i} className={`flex gap-2 text-xs ${m.role==='user'?'flex-row-reverse':''}`}><div className={`p-3 rounded-xl max-w-[85%] ${m.role==='user'?'bg-white border shadow-sm':'bg-violet-100 text-violet-900'}`}>{m.content}</div></div>))} <div ref={scrollRef} /></div>
                    </ScrollArea>
                    <div className="p-3 border-t bg-white relative shrink-0">
                        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); handleSend(); }}>
                            <Input value={input} onChange={e => setInput(e.target.value)} placeholder="Chiedi all'AI..." className="text-xs" />
                            <Button type="submit" size="icon" disabled={loadingChat}><Send className="h-4 w-4" /></Button>
                        </form>
                    </div>
                </TabsContent>
                <TabsContent value="notes" className="flex-1 flex flex-col p-4 m-0 data-[state=inactive]:hidden">
                    <label className="text-xs font-bold text-slate-500 mb-2">Note Interne</label>
                    <Textarea value={internalNotes} onChange={e => setInternalNotes(e.target.value)} className="flex-1 bg-yellow-50/50 border-yellow-200 resize-none text-sm" placeholder="Note per il team..." />
                </TabsContent>
                <TabsContent value="assets" className="flex-1 flex flex-col m-0 overflow-hidden data-[state=inactive]:hidden">
                    <ScrollArea className="flex-1 p-4">
                        <div className="grid grid-cols-3 gap-2">{brandAssets.map(asset => (<div key={asset.id} onClick={() => useAsset(asset.url)} className="aspect-square bg-slate-200 rounded overflow-hidden cursor-pointer hover:ring-2 hover:ring-violet-500 relative group"><img src={asset.url} className="w-full h-full object-cover" /><div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[10px] font-bold">USA</div></div>))}</div>
                    </ScrollArea>
                </TabsContent>
            </Tabs>
        </div>

        {/* RIGHT COLUMN */}
        <div className="w-[70%] flex flex-col h-full bg-white relative">
            <div className="p-3 border-b flex justify-between items-center bg-slate-50/50 shrink-0">
                <div className="flex gap-3 items-center">
                    <Select value={selectedChannel} onValueChange={requestChannelChange}><SelectTrigger className="h-8 w-[130px] text-xs"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(CHANNEL_CONFIG).map(([k, c]: any) => <SelectItem key={k} value={k}>{c.label}</SelectItem>)}</SelectContent></Select>
                    <Select value={selectedFormat} onValueChange={requestFormatChange}><SelectTrigger className="h-8 w-[140px] text-xs"><SelectValue /></SelectTrigger><SelectContent>{CHANNEL_CONFIG[selectedChannel].formats.map((f: any) => <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>)}</SelectContent></Select>
                    <Select onValueChange={handleRemix}><SelectTrigger className="h-8 w-auto px-3 bg-violet-50 border-violet-200 text-violet-700 text-xs font-bold gap-2"><Wand2 className="h-3 w-3"/> Remix</SelectTrigger><SelectContent><SelectItem value="linkedin">LinkedIn</SelectItem><SelectItem value="instagram">Instagram</SelectItem><SelectItem value="facebook">Facebook</SelectItem></SelectContent></Select>
                    <Popover><PopoverTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-blue-600"><History className="h-4 w-4"/></Button></PopoverTrigger><PopoverContent className="w-80 p-0" align="end"><div className="p-2 border-b bg-slate-50 font-bold text-xs">Cronologia Versioni</div><ScrollArea className="h-64">{post.edit_history?.map((entry: any, i: number) => (<div key={i} className="p-3 border-b hover:bg-slate-50 cursor-pointer group" onClick={() => handleRestoreVersion(entry)}><div className="flex justify-between text-[10px] text-slate-400 mb-1"><span>{new Date(entry.timestamp).toLocaleString()}</span><span className="group-hover:text-blue-600 font-bold">Ripristina</span></div><div className="text-xs text-slate-700 line-clamp-2">{entry.copy_text}</div></div>))}</ScrollArea></PopoverContent></Popover>
                </div>
                <div className="flex gap-2">
                    <div className="flex bg-slate-100 rounded-md p-0.5 border mr-2"><button onClick={() => setPreviewMode(false)} className={`px-3 py-1 rounded text-xs font-medium ${!previewMode ? 'bg-white shadow' : 'text-slate-500'}`}>Edit</button><button onClick={() => setPreviewMode(true)} className={`px-3 py-1 rounded text-xs font-medium ${previewMode ? 'bg-white shadow' : 'text-slate-500'}`}>Preview</button></div>
                    <Button onClick={handleSave} size="sm" disabled={saving} className="bg-blue-600 text-white h-8 text-xs">{saving ? "Saving..." : "Salva"}</Button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-slate-100">
                {!previewMode && (
                    <div className="max-w-3xl mx-auto space-y-6">
                        {/* VISUAL & SLIDES */}
                        <div className="flex justify-center bg-white rounded-xl border p-6 shadow-sm relative">
                             {/* OVERLAY DI CARICAMENTO */}
                            {uploading && (
                                <div className="absolute inset-0 bg-white/80 z-50 flex flex-col items-center justify-center rounded-xl">
                                    <Loader2 className="h-10 w-10 animate-spin text-blue-600 mb-2"/>
                                    <p className="text-sm font-bold text-slate-700">{uploadProgressText}</p>
                                </div>
                            )}

                            <div className={`relative group w-full max-w-[400px] bg-slate-50 shadow-inner overflow-hidden rounded-md transition-all duration-500 ${currentFormat.ratio}`}>
                                {currentMediaUrl ? (isVideo ? <video src={currentMediaUrl} className="w-full h-full object-cover" controls key={currentMediaUrl} /> : <img src={currentMediaUrl} className="w-full h-full object-cover" />) : <div className="w-full h-full flex flex-col items-center justify-center text-slate-300"><ImageIcon className="h-10 w-10 mb-2 opacity-20" /><span className="text-xs">Nessun media</span></div>}
                            </div>
                        </div>

                        {/* MEDIA CONTROLS */}
                        <div className="flex gap-2 overflow-x-auto pb-2 px-1">
                            {localMediaUrls.map((url, idx) => (
                                <div key={idx} draggable onDragStart={(e) => handleDragStart(e, idx)} onDragOver={handleDragOver} onDrop={(e) => handleDrop(e, idx)} onClick={() => setCurrentSlide(idx)} className={`relative w-20 h-20 shrink-0 rounded-lg border-2 cursor-pointer overflow-hidden group transition-all ${currentSlide === idx ? 'ring-2 ring-blue-500 border-transparent' : 'border-white hover:border-blue-300'}`}>
                                    {url ? (url.endsWith('.mp4') ? <div className="w-full h-full bg-black flex items-center justify-center"><Video className="h-6 w-6 text-white"/></div> : <img src={url} className="w-full h-full object-cover" />) : <div className="w-full h-full bg-slate-200" />}
                                    <button onClick={(e) => handleDeleteImage(e, idx)} className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity shadow"><X className="h-3 w-3"/></button>
                                </div>
                            ))}
                            <button onClick={addSlide} className="w-20 h-20 shrink-0 rounded-lg border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 hover:text-blue-500 hover:bg-white transition-all"><Plus className="h-6 w-6" /></button>
                        </div>

                        {/* TOOLBAR & PROMPT */}
                        <input type="file" ref={uploadInputRef} className="hidden" accept="image/*,video/*" onChange={handleMediaUpload} />
                        
                        <div className="bg-white p-4 rounded-lg border shadow-sm space-y-3">
                            <div className="flex justify-between items-center">
                                <label className="text-xs font-bold text-violet-600 uppercase flex items-center gap-2"><Sparkles className="h-3 w-3"/> Generazione Slide {currentSlide + 1}</label>
                                <div className="flex gap-2">
                                    {/* NUOVI TASTI: UPLOAD & LIBRERIA */}
                                    <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={handleUploadClick} disabled={uploading}>
                                        <UploadCloud className="h-3 w-3" /> Upload
                                    </Button>
                                    <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={openMediaLibrary}>
                                        <Library className="h-3 w-3" /> Libreria
                                    </Button>
                                    <div className="w-px bg-slate-200 mx-1"></div>
                                    <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={async () => { setGeneratingImg(true); const url = await onGenerateImage(post.id, localPrompt); if(url) { const u = [...localMediaUrls]; u[currentSlide] = url; setLocalMediaUrls(u) } setGeneratingImg(false); }} disabled={generatingImg}>Genera Immagine</Button>
                                    <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={async () => { setGeneratingImg(true); const url = await onGenerateVideo?.(post.id, localPrompt, currentMediaUrl || undefined); if(url) { const u = [...localMediaUrls]; u[currentSlide] = url; setLocalMediaUrls(u) } setGeneratingImg(false); }} disabled={generatingImg}>Genera Video</Button>
                                </div>
                            </div>
                            <Textarea value={localPrompt} onChange={(e) => setLocalPrompt(e.target.value)} className="text-xs min-h-[60px]" placeholder="Descrivi cosa vuoi generare..." />
                        </div>

                        <div className="bg-white p-4 rounded-lg border shadow-sm space-y-2">
                            <div className="flex justify-between items-center">
                                <label className="text-xs font-bold text-slate-500 uppercase">Copy & Testo</label>
                                <div className="flex items-center gap-2 text-xs text-slate-400"><CalendarClock className="h-3 w-3"/><input type="datetime-local" value={localDate} onChange={(e) => setLocalDate(e.target.value)} className="bg-transparent border-none p-0 focus:ring-0" /></div>
                            </div>
                            <Textarea value={localCopy} onChange={(e) => setLocalCopy(e.target.value)} className="min-h-[150px] text-sm leading-relaxed border-none focus:ring-0 p-0 resize-none" placeholder="Scrivi il testo del post..." />
                            <div className="pt-2 border-t mt-2">
                                <div className="flex justify-between items-center mb-2"><span className="text-[10px] font-bold text-slate-400 flex items-center gap-1"><Hash className="h-3 w-3"/> HASHTAGS</span><Button variant="ghost" size="sm" className="h-6 text-[10px] text-blue-600" onClick={handleGenerateHashtags} disabled={generatingTags}>{generatingTags ? "Generando..." : "Genera con AI"}</Button></div>
                                <div className="flex flex-wrap gap-1">{localHashtags.map((tag, i) => <Badge key={i} variant="secondary" className="text-[10px] cursor-pointer hover:bg-slate-200" onClick={() => { setLocalCopy(prev => prev + " " + tag) }}>{tag}</Badge>)}</div>
                            </div>
                        </div>
                    </div>
                )}

                {previewMode && (
                    <div className="h-full flex items-center justify-center pb-20">
                       <div className="w-[375px] h-[750px] bg-white rounded-[40px] border-[12px] border-slate-900 shadow-2xl overflow-hidden flex flex-col relative"><div className="h-6 w-full bg-white flex justify-between px-6 items-center text-[10px] font-bold text-black border-b border-slate-100"><span>9:41</span><div className="flex gap-1"><div className="w-3 h-3 bg-black rounded-full opacity-20"/></div></div><div className="h-12 border-b flex items-center px-4 justify-between bg-white/95 backdrop-blur z-10"><span className="font-bold text-sm capitalize">{selectedChannel}</span><div className="w-6 h-6 bg-slate-200 rounded-full"/></div><div className="flex-1 overflow-y-auto bg-white no-scrollbar"><div className="flex items-center gap-2 p-3"><div className="w-8 h-8 rounded-full bg-gradient-to-tr from-yellow-400 to-purple-600 p-0.5"><div className="w-full h-full bg-white rounded-full p-0.5"><div className="w-full h-full bg-slate-200 rounded-full"/></div></div><div className="flex flex-col"><span className="text-xs font-bold">Brand Name</span><span className="text-[10px] text-slate-500">Sponsorizzato</span></div></div><div className={`w-full bg-slate-100 ${currentFormat.ratio}`}>{currentMediaUrl ? (isVideo ? <video src={currentMediaUrl} className="w-full h-full object-cover" /> : <img src={currentMediaUrl} className="w-full h-full object-cover" />) : <div className="w-full h-full flex items-center justify-center text-slate-300">MEDIA</div>}</div><div className="px-3 py-4"><p className="text-sm leading-tight"><span className="font-bold mr-1">Brand Name</span>{localCopy || "Il tuo copy apparirà qui..."}</p><div className="flex flex-wrap gap-1 mt-2 text-blue-600 text-xs">{localHashtags.map(t => <span key={t}>{t} </span>)}</div></div></div><div className="h-16 border-t bg-white flex justify-around items-center px-4"><div className="w-6 h-6 bg-slate-900 rounded-lg"/><div className="w-6 h-6 bg-slate-300 rounded-lg"/><div className="w-6 h-6 bg-slate-300 rounded-lg"/><div className="w-6 h-6 bg-slate-300 rounded-lg"/></div></div>
                    </div>
                )}
            </div>
        </div>
      </SheetContent>
    </Sheet>

    <Dialog open={showFormatWarning} onOpenChange={setShowFormatWarning}>
        <DialogContent><DialogHeader><DialogTitle className="flex items-center gap-2 text-amber-600"><AlertTriangle className="h-5 w-5" /> Magic Resize</DialogTitle><DialogDescription>Vuoi adattare automaticamente i media?</DialogDescription></DialogHeader><DialogFooter><Button variant="ghost" onClick={confirmChange}>No</Button><Button onClick={confirmChange}>Sì (Simulato)</Button></DialogFooter></DialogContent>
    </Dialog>
    
    {/* DIALOG LIBRERIA */}
    <Dialog open={isLibraryOpen} onOpenChange={setIsLibraryOpen}>
        <DialogContent className="max-w-3xl h-[80vh] flex flex-col">
            <DialogHeader><DialogTitle>Libreria Media</DialogTitle></DialogHeader>
            <Tabs defaultValue="brand" className="flex-1 flex flex-col overflow-hidden">
                <TabsList><TabsTrigger value="brand">Brand Assets</TabsTrigger><TabsTrigger value="recent">Recenti</TabsTrigger></TabsList>
                <TabsContent value="brand" className="flex-1 overflow-y-auto p-2">
                    {loadingLibrary ? <div className="flex justify-center p-8"><Loader2 className="animate-spin"/></div> : 
                    <div className="grid grid-cols-4 gap-4">{libraryAssets.brand.map((asset:any) => <div key={asset.id} onClick={() => selectFromLibrary(asset.url)} className="aspect-square bg-slate-100 rounded overflow-hidden cursor-pointer hover:ring-2 hover:ring-blue-500"><img src={asset.url} className="w-full h-full object-cover"/></div>)}</div>}
                </TabsContent>
                <TabsContent value="recent" className="flex-1 overflow-y-auto p-2">
                    {loadingLibrary ? <div className="flex justify-center p-8"><Loader2 className="animate-spin"/></div> : 
                    <div className="grid grid-cols-4 gap-4">{libraryAssets.recent.map((asset:any, i:number) => <div key={i} onClick={() => selectFromLibrary(asset.url)} className="aspect-square bg-slate-100 rounded overflow-hidden cursor-pointer hover:ring-2 hover:ring-blue-500">{asset.type === 'video' ? <video src={asset.url} className="w-full h-full object-cover"/> : <img src={asset.url} className="w-full h-full object-cover"/>}</div>)}</div>}
                </TabsContent>
            </Tabs>
        </DialogContent>
    </Dialog>
    </>
  )
}