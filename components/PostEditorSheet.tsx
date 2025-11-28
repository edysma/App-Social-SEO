"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog" 
import { Send, Bot, User, Sparkles, RefreshCw, Loader2, Instagram, Facebook, Linkedin, Video, Plus, Trash2, Image as ImageIcon, UploadCloud, Paperclip, X, AlertCircle, CalendarClock, AlertTriangle } from "lucide-react"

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
  isOpen: boolean
  onClose: () => void
  onSave: (postId: string, updates: any) => Promise<void>
  onGenerateImage: (postId: string, prompt: string) => Promise<string | null>
  onGenerateVideo?: (postId: string, prompt: string, imageUrl?: string) => Promise<string | null>
}

export function PostEditorSheet({ post, isOpen, onClose, onSave, onGenerateImage, onGenerateVideo }: PostEditorSheetProps) {
  const [messages, setMessages] = useState<any[]>([])
  const [input, setInput] = useState("")
  const [loadingChat, setLoadingChat] = useState(false)
  const [generatingImg, setGeneratingImg] = useState(false)
  const [saving, setSaving] = useState(false)

  // Stati locali
  const [localCopy, setLocalCopy] = useState("")
  const [localPrompt, setLocalPrompt] = useState("")
  const [localDate, setLocalDate] = useState("")
  const [localMediaUrls, setLocalMediaUrls] = useState<string[]>([])
  const [currentSlide, setCurrentSlide] = useState(0) 
  
  const [selectedChannel, setSelectedChannel] = useState("instagram")
  const [selectedFormat, setSelectedFormat] = useState("feed")
  
  // Stati per cambio formato sicuro
  const [showFormatWarning, setShowFormatWarning] = useState(false)
  const [pendingChange, setPendingChange] = useState<{ type: 'channel' | 'format', value: string } | null>(null)
  
  const [chatImage, setChatImage] = useState<string | null>(null)
  const chatFileInputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const uploadInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (post) {
      setLocalCopy(post.copy_text || "")
      setLocalPrompt(post.media_prompt || "")
      
      if (post.scheduled_at) {
          try {
            const d = new Date(post.scheduled_at);
            const localIso = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
            setLocalDate(localIso);
          } catch (e) { setLocalDate("") }
      } else {
          setLocalDate("")
      }

      const imgs = Array.isArray(post.media_urls) && post.media_urls.length > 0 ? post.media_urls : (post.media_url ? [post.media_url] : [])
      setLocalMediaUrls(imgs.length > 0 ? imgs : [""])
      setCurrentSlide(0)
      
      const channel = post.channel?.toLowerCase() || "instagram"
      const validChannel = CHANNEL_CONFIG[channel] ? channel : "instagram"
      setSelectedChannel(validChannel)
      setSelectedFormat(post.post_type?.toLowerCase() || CHANNEL_CONFIG[validChannel].formats[0].id)
      
      setMessages([{ role: 'model', content: `Sto modificando il post per ${CHANNEL_CONFIG[validChannel].label}. Come posso aiutarti?` }])
    }
  }, [post])

  useEffect(() => { scrollRef.current?.scrollIntoView({ behavior: "smooth" }) }, [messages])

  // --- GESTIONE CAMBIO FORMATO SICURO ---
  const hasMedia = localMediaUrls.some(u => u && u.length > 0 && !u.startsWith('http://placeholder'));

  const requestChannelChange = (newChannel: string) => {
      if (hasMedia) {
          setPendingChange({ type: 'channel', value: newChannel })
          setShowFormatWarning(true)
      } else {
          executeChannelChange(newChannel)
      }
  }

  const requestFormatChange = (newFormat: string) => {
      if (hasMedia) {
          setPendingChange({ type: 'format', value: newFormat })
          setShowFormatWarning(true)
      } else {
          setSelectedFormat(newFormat)
      }
  }

  const confirmChange = () => {
      if (pendingChange?.type === 'channel') executeChannelChange(pendingChange.value)
      if (pendingChange?.type === 'format') setSelectedFormat(pendingChange.value)
      setShowFormatWarning(false)
      setPendingChange(null)
  }

  const executeChannelChange = (c: string) => {
      setSelectedChannel(c)
      setSelectedFormat(CHANNEL_CONFIG[c].formats[0].id)
  }

  // --- LOGICA SALVATAGGIO ---
  async function handleSave() {
    setSaving(true)
    const urlsToSave = localMediaUrls.filter(u => u !== "")
    let isoDate = null;
    if (localDate) {
        isoDate = new Date(localDate).toISOString();
    }

    await onSave(post.id, { 
        copy_text: localCopy, 
        media_prompt: localPrompt,
        channel: selectedChannel,
        post_type: selectedFormat,
        scheduled_at: isoDate,
        media_urls: urlsToSave.length > 0 ? urlsToSave : null,
        media_url: urlsToSave.length > 0 ? urlsToSave[0] : null 
    })
    setSaving(false)
    onClose()
  }

  const handleChatFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return
    const reader = new FileReader(); reader.onloadend = () => setChatImage(reader.result as string); reader.readAsDataURL(file); e.target.value = ""
  }
  
  async function handleSend() {
    if (!input.trim() && !chatImage) return
    const userMsg = { role: 'user', content: input, image: chatImage }
    setMessages(prev => [...prev, userMsg]); setInput(""); setChatImage(null); setLoadingChat(true)
    try {
      const response = await fetch("/api/post-editor-chat", {
        method: "POST",
        body: JSON.stringify({ messages: [...messages, userMsg], currentPost: { ...post, copy_text: localCopy, media_prompt: localPrompt } })
      })
      const data = await response.json()
      if (data.reply) setMessages(prev => [...prev, { role: 'model', content: data.reply }])
      if (data.updates) { if (data.updates.copy_text) setLocalCopy(data.updates.copy_text); if (data.updates.media_prompt) setLocalPrompt(data.updates.media_prompt) }
    } catch (e) { } finally { setLoadingChat(false) }
  }

  const addSlide = () => { setLocalMediaUrls(prev => [...prev, ""]); setCurrentSlide(localMediaUrls.length) }
  
  const handleDeleteImage = (e: React.MouseEvent, index: number) => {
      e.stopPropagation()
      if (localMediaUrls.length <= 1) {
          setLocalMediaUrls([""]) 
      } else {
          const newUrls = localMediaUrls.filter((_, i) => i !== index)
          setLocalMediaUrls(newUrls)
          if (currentSlide >= newUrls.length) setCurrentSlide(newUrls.length - 1)
      }
  }

  const handleDragStart = (e: React.DragEvent, index: number) => {
      e.dataTransfer.setData("imgIdx", index.toString())
  }
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault() }
  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
      e.preventDefault()
      const dragIndex = parseInt(e.dataTransfer.getData("imgIdx"))
      if (dragIndex === dropIndex) return;
      const newUrls = [...localMediaUrls];
      const [movedItem] = newUrls.splice(dragIndex, 1);
      newUrls.splice(dropIndex, 0, movedItem);
      setLocalMediaUrls(newUrls);
      if (currentSlide === dragIndex) setCurrentSlide(dropIndex);
  }

  const handleUploadClick = () => uploadInputRef.current?.click()
  const handleFileSelected = (e: any) => alert("Usa l'upload nella dashboard per ora.")

  if (!post) return null
  const currentConfig = CHANNEL_CONFIG[selectedChannel]
  const currentFormat = currentConfig.formats.find((f: any) => f.id === selectedFormat) || currentConfig.formats[0]
  const currentMediaUrl = localMediaUrls[currentSlide] || ""
  const isVideo = currentMediaUrl.endsWith('.mp4') || post.post_type?.toLowerCase().includes('video') || post.post_type?.toLowerCase().includes('reel');

  return (
    <>
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-[1100px] p-0 flex flex-row h-full overflow-hidden gap-0" side="right">
        <div className="sr-only"><SheetTitle>Editor</SheetTitle><SheetDescription>Modifica post</SheetDescription></div>
        
        <div className="w-[35%] flex flex-col border-r bg-slate-50 h-full">
            <div className="p-4 border-b bg-white font-semibold flex items-center gap-2 text-sm text-slate-800 shrink-0">
                <Sparkles className="h-4 w-4 text-violet-600" /> Editor Assistant
            </div>
            <div className="flex-1 overflow-hidden relative">
                <ScrollArea className="h-full w-full p-4">
                    <div className="space-y-4 pb-4">
                        {messages.map((m, i) => (
                            <div key={i} className={`flex gap-2 text-xs ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                                <div className={`p-3 rounded-xl max-w-[85%] ${m.role === 'user' ? 'bg-white border shadow-sm' : 'bg-violet-100 text-violet-900'}`}>
                                    {m.image && <img src={m.image} className="w-full h-auto rounded mb-2" />}
                                    {m.content}
                                </div>
                            </div>
                        ))}
                        <div ref={scrollRef} />
                    </div>
                </ScrollArea>
            </div>
            <div className="p-4 border-t bg-white relative shrink-0">
                {chatImage && <div className="absolute bottom-full left-4 mb-2 bg-white p-1 rounded border shadow"><img src={chatImage} className="h-12 w-12 object-cover" /><button onClick={() => setChatImage(null)} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5"><X className="h-3 w-3"/></button></div>}
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); handleSend(); }}>
                    <input type="file" ref={chatFileInputRef} className="hidden" accept="image/*" onChange={handleChatFileSelect} />
                    <Button type="button" variant="ghost" size="icon" onClick={() => chatFileInputRef.current?.click()}><Paperclip className="h-4 w-4" /></Button>
                    <Input value={input} onChange={e => setInput(e.target.value)} placeholder="Scrivi..." className="text-xs" />
                    <Button type="submit" size="icon" disabled={loadingChat}><Send className="h-4 w-4" /></Button>
                </form>
            </div>
        </div>

        <div className="w-[65%] flex flex-col h-full bg-white">
            <div className="p-3 border-b flex justify-between items-center bg-slate-50/50 shrink-0">
                <div className="flex gap-3 items-center">
                    {/* SELECT CANALE PROTETTO */}
                    <Select value={selectedChannel} onValueChange={requestChannelChange}>
                        <SelectTrigger className="h-8 w-[130px] text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>{Object.entries(CHANNEL_CONFIG).map(([k, c]: any) => <SelectItem key={k} value={k}>{c.label}</SelectItem>)}</SelectContent>
                    </Select>
                    
                    {/* SELECT FORMATO PROTETTO */}
                    <Select value={selectedFormat} onValueChange={requestFormatChange}>
                        <SelectTrigger className="h-8 w-[140px] text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>{CHANNEL_CONFIG[selectedChannel].formats.map((f: any) => <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>)}</SelectContent>
                    </Select>

                    <div className="flex items-center gap-2 border rounded-md px-2 bg-white h-8">
                        <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                        <input type="datetime-local" value={localDate} onChange={(e) => setLocalDate(e.target.value)} className="text-xs border-0 focus:ring-0 p-0 text-slate-600 bg-transparent w-[110px]" />
                    </div>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={onClose} className="h-8 text-xs">Annulla</Button>
                    <Button onClick={handleSave} size="sm" disabled={saving} className="bg-blue-600 text-white h-8 text-xs">{saving ? "Salvando..." : "Salva"}</Button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="space-y-4">
                    <div className="flex justify-center bg-slate-100 rounded-xl border p-6">
<div className={`relative group w-full max-w-[360px] bg-white shadow-md overflow-hidden rounded-md transition-all duration-500 ease-in-out ${currentFormat.ratio}`}>
    {currentMediaUrl ? (
        isVideo ? (
            <video 
                key={currentMediaUrl} 
                src={currentMediaUrl} 
                className="w-full h-full object-cover" 
                controls 
                autoPlay 
                muted 
                loop 
            />
        ) : (
            <img src={currentMediaUrl} className="w-full h-full object-cover" />
        )
    ) : (
        <div className="w-full h-full flex flex-col items-center justify-center text-slate-300"><ImageIcon className="h-8 w-8 mb-2" /><span className="text-xs">Vuoto</span></div>
    )}
</div>
                    </div>

                    <div className="flex gap-2 overflow-x-auto pb-2 px-1">
                        {localMediaUrls.map((url, idx) => (
                            <div 
                                key={idx} 
                                draggable
                                onDragStart={(e) => handleDragStart(e, idx)}
                                onDragOver={handleDragOver}
                                onDrop={(e) => handleDrop(e, idx)}
                                onClick={() => setCurrentSlide(idx)} 
                                className={`relative w-16 h-16 shrink-0 rounded border cursor-pointer overflow-hidden group transition-all ${currentSlide === idx ? 'ring-2 ring-blue-500 border-transparent' : 'opacity-80 hover:opacity-100'}`}
                            >
                                {url ? (
                                    url.endsWith('.mp4') ? <div className="w-full h-full bg-black flex items-center justify-center"><Video className="h-5 w-5 text-white"/></div> : <img src={url} className="w-full h-full object-cover" />
                                ) : <div className="w-full h-full bg-slate-100" />}
                                
                                <button 
                                    onClick={(e) => handleDeleteImage(e, idx)}
                                    className="absolute top-0.5 right-0.5 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 shadow-sm"
                                    title="Elimina"
                                >
                                    <X className="h-3 w-3" />
                                </button>
                                <div className="absolute bottom-0 left-0 bg-black/60 text-white text-[9px] px-1.5 py-0.5 rounded-tr">{idx + 1}</div>
                            </div>
                        ))}
                        <button onClick={addSlide} className="w-16 h-16 shrink-0 rounded border border-dashed flex items-center justify-center hover:bg-slate-50 transition-colors text-slate-400 hover:text-blue-500 hover:border-blue-400"><Plus className="h-6 w-6" /></button>
                    </div>

                    <div className="bg-slate-50 p-3 rounded border">
                        <div className="flex justify-between mb-2">
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Prompt Generativo - Slide {currentSlide + 1}</label>
                            <div className="flex gap-1">
                                <Button size="sm" variant="ghost" className="h-5 text-xs text-blue-600" onClick={async () => {
                                    setGeneratingImg(true); const url = await onGenerateImage(post.id, localPrompt); 
                                    if(url) { const u = [...localMediaUrls]; u[currentSlide] = url; setLocalMediaUrls(u) } 
                                    setGeneratingImg(false);
                                }} disabled={generatingImg}>Genera Img</Button>
                                
                                <Button size="sm" variant="ghost" className="h-5 text-xs text-red-600" onClick={async () => {
                                    setGeneratingImg(true); 
                                    const url = await onGenerateVideo?.(post.id, localPrompt, currentMediaUrl || undefined);
                                    if(url) { const u = [...localMediaUrls]; u[currentSlide] = url; setLocalMediaUrls(u) }
                                    setGeneratingImg(false);
                                }} disabled={generatingImg}>Genera Video</Button>
                            </div>
                        </div>
                        <Textarea value={localPrompt} onChange={(e) => setLocalPrompt(e.target.value)} className="text-xs min-h-[50px] bg-white" placeholder="Descrizione..." />
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-xs font-bold uppercase text-slate-500">Copy</label>
                    <Textarea value={localCopy} onChange={(e) => setLocalCopy(e.target.value)} className="min-h-[150px] text-sm" placeholder="Testo del post..." />
                </div>
            </div>
        </div>
      </SheetContent>
    </Sheet>

    {/* DIALOG DI CONFERMA CAMBIO FORMATO */}
    <Dialog open={showFormatWarning} onOpenChange={setShowFormatWarning}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-amber-600">
                    <AlertTriangle className="h-5 w-5" /> Attenzione al formato
                </DialogTitle>
                <DialogDescription>
                    Hai già generato delle immagini per questo post. Cambiando formato, le immagini esistenti potrebbero non adattarsi bene al nuovo layout.
                    <br/><br/>
                    Vuoi procedere comunque? (Le immagini non verranno cancellate, potrai rigenerarle manualmente).
                </DialogDescription>
            </DialogHeader>
            <DialogFooter>
                <Button variant="outline" onClick={() => { setShowFormatWarning(false); setPendingChange(null); }}>Annulla</Button>
                <Button onClick={confirmChange}>Procedi</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    </>
  )
}