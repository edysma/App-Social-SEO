"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Textarea } from "./ui/textarea"
import { Badge } from "./ui/badge"
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "./ui/sheet"
import { ScrollArea } from "./ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select" 
import { Send, Bot, User, Sparkles, RefreshCw, Loader2, Instagram, Facebook, Linkedin, Video, Plus, Trash2, Image as ImageIcon, UploadCloud, Paperclip, X, AlertCircle } from "lucide-react"

// --- CONFIGURAZIONE FORMATI E CANALI ---
const CHANNEL_CONFIG: any = {
  instagram: {
    label: "Instagram",
    icon: <Instagram className="h-4 w-4 text-pink-600" />,
    formats: [
      { id: 'feed', label: 'Feed (1:1)', ratio: 'aspect-square' },
      { id: 'portrait', label: 'Portrait (4:5)', ratio: 'aspect-[4/5]' },
      { id: 'story', label: 'Story (9:16)', ratio: 'aspect-[9/16]' },
      { id: 'reel', label: 'Reel (9:16)', ratio: 'aspect-[9/16]' },
      { id: 'carousel', label: 'Carosello (1:1)', ratio: 'aspect-square' }
    ]
  },
  facebook: {
    label: "Facebook",
    icon: <Facebook className="h-4 w-4 text-blue-600" />,
    formats: [
      { id: 'feed', label: 'Feed (Landscape)', ratio: 'aspect-video' },
      { id: 'square', label: 'Feed (Square)', ratio: 'aspect-square' },
      { id: 'story', label: 'Story (9:16)', ratio: 'aspect-[9/16]' }
    ]
  },
  linkedin: {
    label: "LinkedIn",
    icon: <Linkedin className="h-4 w-4 text-blue-700" />,
    formats: [
      { id: 'post', label: 'Post (Quadrato)', ratio: 'aspect-square' },
      { id: 'article', label: 'Articolo/Link', ratio: 'aspect-video' },
      { id: 'document', label: 'Carosello PDF', ratio: 'aspect-[1/1.41]' }
    ]
  },
  tiktok: {
    label: "TikTok",
    icon: <Video className="h-4 w-4 text-black" />,
    formats: [
      { id: 'video', label: 'Video (9:16)', ratio: 'aspect-[9/16]' }
    ]
  }
}

interface PostEditorSheetProps {
  post: any | null
  isOpen: boolean
  onClose: () => void
  onSave: (postId: string, updates: any) => Promise<void>
  onGenerateImage: (postId: string, prompt: string) => Promise<string | null>
}

export function PostEditorSheet({ post, isOpen, onClose, onSave, onGenerateImage }: PostEditorSheetProps) {
  const [messages, setMessages] = useState<any[]>([])
  const [input, setInput] = useState("")
  const [loadingChat, setLoadingChat] = useState(false)
  const [generatingImg, setGeneratingImg] = useState(false)
  const [saving, setSaving] = useState(false)

  // Stati locali editing
  const [localCopy, setLocalCopy] = useState("")
  const [localPrompt, setLocalPrompt] = useState("")
  
  // GESTIONE CAROSELLO
  const [localMediaUrls, setLocalMediaUrls] = useState<string[]>([])
  const [currentSlide, setCurrentSlide] = useState(0) 
  
  // Configurazione visuale
  const [selectedChannel, setSelectedChannel] = useState("instagram")
  const [selectedFormat, setSelectedFormat] = useState("feed")
  
  // STATI CHAT IMAGE REFERENCE
  const [chatImage, setChatImage] = useState<string | null>(null)
  const chatFileInputRef = useRef<HTMLInputElement>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  const uploadInputRef = useRef<HTMLInputElement>(null)

  // Inizializzazione
  useEffect(() => {
    if (post) {
      setLocalCopy(post.copy_text || "")
      setLocalPrompt(post.media_prompt || "")
      
      const imgs = Array.isArray(post.media_urls) && post.media_urls.length > 0 
        ? post.media_urls 
        : (post.media_url ? [post.media_url] : [])
      
      setLocalMediaUrls(imgs.length > 0 ? imgs : [""])
      setCurrentSlide(0)
      
      const channel = post.channel?.toLowerCase() || "instagram"
      const validChannel = CHANNEL_CONFIG[channel] ? channel : "instagram"
      setSelectedChannel(validChannel)
      
      const config = CHANNEL_CONFIG[validChannel]
      let initialFormat = config.formats[0].id
      const savedType = post.post_type?.toLowerCase()
      
      if (savedType) {
          const exactMatch = config.formats.find((f: any) => f.id === savedType)
          if (exactMatch) initialFormat = savedType
          else if (savedType.includes('reel') || savedType.includes('video')) initialFormat = config.formats.find((f: any) => f.id === 'reel' || f.id === 'video')?.id || initialFormat
          else if (savedType.includes('story')) initialFormat = config.formats.find((f: any) => f.id === 'story')?.id || initialFormat
           else if (savedType.includes('carousel') || savedType.includes('document')) initialFormat = config.formats.find((f: any) => f.id === 'carousel' || f.id === 'document')?.id || initialFormat
      }
      setSelectedFormat(initialFormat)

      // MESSAGGIO DI BENVENUTO INTELLIGENTE
      const initialMessages = [
        { role: 'model', content: `Sto modificando il post per ${validChannel}. Come posso aiutarti?` }
      ]

      // Se c'è un feedback del cliente, lo iniettiamo subito in chat!
      if (post.client_feedback && (post.status === 'changes_requested' || post.status === 'draft')) {
          initialMessages.push({
              role: 'system',
              content: `🚨 FEEDBACK CLIENTE: "${post.client_feedback}"`
          })
          initialMessages.push({
              role: 'model',
              content: "Vedo che il cliente ha richiesto modifiche. Vuoi che applichi subito i suggerimenti del feedback?"
          })
      }

      setMessages(initialMessages)
    }
  }, [post])

  useEffect(() => {
    if (scrollRef.current) {
        scrollRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [messages])

  const handleChannelChange = (newChannel: string) => {
    setSelectedChannel(newChannel)
    const config = CHANNEL_CONFIG[newChannel]
    setSelectedFormat(config.formats[0].id)
    setMessages(prev => [...prev, { 
        role: 'system', 
        content: `⚠️ Canale cambiato in ${CHANNEL_CONFIG[newChannel].label}.` 
    }])
  }

  // --- GESTIONE SLIDE ---
  const addSlide = () => {
    setLocalMediaUrls(prev => [...prev, ""]) 
    setCurrentSlide(localMediaUrls.length)
  }

  const removeSlide = (e: React.MouseEvent, index: number) => {
    e.stopPropagation()
    if (localMediaUrls.length <= 1) {
        setLocalMediaUrls([""]) 
        return
    }
    const newUrls = localMediaUrls.filter((_, i) => i !== index)
    setLocalMediaUrls(newUrls)
    if (currentSlide >= newUrls.length) setCurrentSlide(newUrls.length - 1)
  }

  // --- GESTIONE CHAT IMAGE REFERENCE ---
  const handleChatFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onloadend = () => {
      setChatImage(reader.result as string)
    }
    reader.readAsDataURL(file)
    e.target.value = ""
  }

  // --- UPLOAD MEDIA FINALE ---
  const handleUploadClick = () => {
    uploadInputRef.current?.click()
  }
  
  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
      alert("Per l'upload finale usa il tasto nella dashboard principale o attendi il prossimo update!")
  }


  if (!post) return null

  const currentConfig = CHANNEL_CONFIG[selectedChannel]
  const currentFormat = currentConfig.formats.find((f: any) => f.id === selectedFormat) || currentConfig.formats[0]
  const currentMediaUrl = localMediaUrls[currentSlide] || ""

  // INVIO CHAT (Multimodale + Context Feedback)
  async function handleSend() {
    if (!input.trim() && !chatImage) return

    const userMsg = { 
        role: 'user', 
        content: input,
        image: chatImage 
    }

    setMessages(prev => [...prev, userMsg])
    setInput("")
    setChatImage(null)
    setLoadingChat(true)

    try {
      // Aggiungiamo il feedback cliente al contesto dell'API se presente
      // Così l'AI sa cosa deve correggere anche se l'utente scrive solo "Fallo"
      const contextMessages = [...messages, userMsg];
      
      if (post.client_feedback) {
          // Trucco: iniettiamo il feedback come messaggio di sistema nascosto prima dell'ultimo messaggio
          contextMessages.splice(contextMessages.length - 1, 0, {
              role: 'system',
              content: `CONTEXT: Il cliente ha rifiutato la versione precedente con questo feedback: "${post.client_feedback}". Assicurati che le modifiche risolvano questo punto.`
          })
      }

      const response = await fetch("/api/post-editor-chat", {
        method: "POST",
        body: JSON.stringify({
          messages: contextMessages,
          currentPost: { 
              ...post, 
              copy_text: localCopy, 
              media_prompt: localPrompt,
              channel: selectedChannel,
              post_type: selectedFormat 
          }
        })
      })
      const data = await response.json()
      
      if (data.reply) {
        setMessages(prev => [...prev, { role: 'model', content: data.reply }])
      }
      
      if (data.updates) {
        if (data.updates.copy_text) setLocalCopy(data.updates.copy_text)
        if (data.updates.media_prompt) setLocalPrompt(data.updates.media_prompt)
      }

    } catch (e) { alert("Errore chat") }
    setLoadingChat(false)
  }

  async function handleImageGen() {
    if (!localPrompt) { alert("Scrivi un prompt prima."); return }
    setGeneratingImg(true)
    
    // INIEZIONE FORMATO NEL PROMPT
    const enhancedPrompt = `${localPrompt}. Format: ${currentFormat.promptSuffix || 'square'}.`
    
    const newUrl = await onGenerateImage(post.id, enhancedPrompt)
    
    if (newUrl) {
        const newUrls = [...localMediaUrls]
        newUrls[currentSlide] = newUrl
        setLocalMediaUrls(newUrls)
    }
    setGeneratingImg(false)
  }

  async function handleSave() {
    setSaving(true)
    const urlsToSave = localMediaUrls.filter(u => u !== "")
    
    await onSave(post.id, { 
        copy_text: localCopy, 
        media_prompt: localPrompt,
        channel: selectedChannel,
        post_type: selectedFormat,
        media_urls: urlsToSave.length > 0 ? urlsToSave : null,
        media_url: urlsToSave.length > 0 ? urlsToSave[0] : null 
    })
    setSaving(false)
    onClose()
  }

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-[1100px] p-0 flex flex-row overflow-hidden gap-0" side="right">
        
        <div className="sr-only">
            <SheetTitle>Editor Post</SheetTitle>
            <SheetDescription>Modifica post</SheetDescription>
        </div>
        
        {/* COLONNA SINISTRA: CHAT */}
        <div className="w-[35%] flex flex-col border-r bg-slate-50 h-full">
            <div className="p-4 border-b bg-white font-semibold flex items-center gap-2 text-sm">
                <Sparkles className="h-4 w-4 text-violet-600" /> Editor Assistant
            </div>
            
            <ScrollArea className="flex-1 p-4">
                <div className="space-y-4">
                    {messages.map((m, i) => (
                        <div key={i} className={`flex flex-col gap-1 ${m.role === 'user' ? 'items-end' : 'items-start'} ${m.role === 'system' ? 'items-center' : ''}`}>
                            
                            <div className={`flex gap-2 max-w-[90%] ${m.role === 'user' ? 'flex-row-reverse' : ''} ${m.role === 'system' ? 'justify-center w-full' : ''}`}>
                                {m.role === 'system' ? (
                                    <span className="text-[10px] bg-red-50 text-red-600 px-3 py-1.5 rounded-lg border border-red-100 text-center leading-tight font-medium shadow-sm w-full">
                                        {m.content}
                                    </span>
                                ) : (
                                    <>
                                        <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${m.role === 'user' ? 'bg-slate-200' : 'bg-violet-100 text-violet-600'}`}>
                                            {m.role === 'user' ? <User className="h-3 w-3" /> : <Bot className="h-3 w-3" />}
                                        </div>
                                        <div className={`p-3 rounded-xl text-xs leading-relaxed ${m.role === 'user' ? 'bg-white border shadow-sm' : 'bg-violet-50 text-violet-900'}`}>
                                            {m.image && (
                                                <img src={m.image} alt="Reference" className="w-full h-auto max-h-32 object-cover rounded-lg mb-2 border border-slate-200" />
                                            )}
                                            {m.content}
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
                    {loadingChat && <div className="text-xs text-slate-400 p-2">Sta analizzando...</div>}
                    <div ref={scrollRef} />
                </div>
            </ScrollArea>

            <div className="p-4 border-t bg-white relative">
                {chatImage && (
                    <div className="absolute bottom-full left-4 mb-2 bg-white p-2 rounded-lg shadow-lg border border-slate-200 flex items-start gap-2 animate-in slide-in-from-bottom-2">
                        <img src={chatImage} alt="Preview" className="h-16 w-16 object-cover rounded-md" />
                        <button onClick={() => setChatImage(null)} className="text-slate-400 hover:text-red-500"><X className="h-4 w-4" /></button>
                    </div>
                )}
                
                <form className="flex gap-2 items-end" onSubmit={(e) => { e.preventDefault(); handleSend(); }}>
                    <input 
                        type="file" 
                        ref={chatFileInputRef} 
                        className="hidden" 
                        accept="image/*" 
                        onChange={handleChatFileSelect} 
                    />
                    <Button 
                        type="button" 
                        variant="ghost" 
                        size="icon" 
                        className="shrink-0 text-slate-500 hover:text-violet-600"
                        onClick={() => chatFileInputRef.current?.click()}
                        title="Allega immagine di riferimento"
                    >
                        <Paperclip className="h-4 w-4" />
                    </Button>
                    
                    <Input 
                        value={input} 
                        onChange={e => setInput(e.target.value)} 
                        placeholder="Chiedi modifiche..." 
                        className="flex-1 text-sm" 
                    />
                    <Button type="submit" size="icon" disabled={loadingChat || (!input.trim() && !chatImage)}>
                        <Send className="h-4 w-4" />
                    </Button>
                </form>
            </div>
        </div>

        {/* COLONNA DESTRA: PREVIEW & CONFIG */}
        <div className="w-[65%] flex flex-col h-full bg-white">
            
            {/* HEADER TOOLBAR */}
            <div className="p-3 border-b flex justify-between items-center bg-slate-50/50">
                <div className="flex gap-3 items-center">
                    
                    {/* BANNER FEEDBACK IN TESTATA (Se presente) */}
                    {post.client_feedback && (post.status === 'changes_requested') && (
                         <div className="flex items-center gap-2 bg-red-50 text-red-700 px-3 py-1 rounded-full text-xs font-medium border border-red-100 animate-pulse">
                             <AlertCircle className="h-3 w-3" />
                             Feedback Cliente Attivo
                         </div>
                    )}

                    <div className="h-6 w-px bg-slate-200 mx-2" />

                    {/* Selettori */}
                    <div>
                        <Select value={selectedChannel} onValueChange={handleChannelChange}>
                            <SelectTrigger className="h-8 w-[130px] bg-white text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {Object.entries(CHANNEL_CONFIG).map(([key, conf]: any) => (
                                    <SelectItem key={key} value={key} className="text-xs"><div className="flex items-center gap-2">{conf.icon} {conf.label}</div></SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Select value={selectedFormat} onValueChange={setSelectedFormat}>
                            <SelectTrigger className="h-8 w-[140px] bg-white text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {currentConfig.formats.map((f: any) => (
                                    <SelectItem key={f.id} value={f.id} className="text-xs">{f.label}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={onClose} className="h-8 text-xs">Annulla</Button>
                    <Button onClick={handleSave} size="sm" disabled={saving} className="bg-blue-600 text-white h-8 text-xs">{saving ? "Salvando..." : "Salva"}</Button>
                </div>
            </div>

            {/* AREA CONTENUTO SCROLLABILE */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/30">
                
                {/* ALERT FEEDBACK ESTESO SOPRA AL POST */}
                {post.client_feedback && (post.status === 'changes_requested') && (
                    <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-md shadow-sm">
                        <div className="flex gap-2">
                            <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
                            <div>
                                <h3 className="text-sm font-bold text-red-800 uppercase tracking-wide">Richiesta Modifica Cliente</h3>
                                <p className="text-sm text-red-700 mt-1 italic">"{post.client_feedback}"</p>
                            </div>
                        </div>
                    </div>
                )}

                <div className="space-y-4">
                    <div className="flex justify-between items-center px-1">
                        <label className="text-xs font-bold uppercase text-slate-500">Visual & Slide</label>
                        <Badge variant="secondary" className="text-[10px] font-mono">Slide {currentSlide + 1} di {localMediaUrls.length}</Badge>
                    </div>
                    
                    {/* Anteprima */}
                    <div className="flex justify-center bg-slate-200/50 rounded-xl border border-slate-200 p-6 shadow-inner">
                        <div className={`relative group w-full max-w-[360px] bg-white shadow-md overflow-hidden rounded-md border border-slate-100 transition-all duration-300 ${currentFormat.ratio}`}>
                            {currentMediaUrl ? (
                                <img src={currentMediaUrl} className="w-full h-full object-cover" alt="Preview" />
                            ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 bg-white">
                                    <ImageIcon className="h-8 w-8 mb-2 opacity-50" />
                                    <span className="text-xs">Slide Vuota</span>
                                </div>
                            )}
                            <div className="absolute bottom-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                <Button size="sm" variant="secondary" className="shadow-lg h-8 text-xs" onClick={handleUploadClick}>
                                    <UploadCloud className="h-3 w-3 mr-2" /> Upload
                                </Button>
                                <Button size="sm" variant="secondary" className="shadow-lg h-8 text-xs" onClick={handleImageGen} disabled={generatingImg}>
                                    {generatingImg ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3 mr-2" />}
                                    {currentMediaUrl ? "Rigenera" : "Genera"}
                                </Button>
                            </div>
                        </div>
                    </div>
                    
                    <input type="file" ref={uploadInputRef} className="hidden" onChange={handleFileSelected} />

                    {/* Filmstrip */}
                    <div className="flex gap-2 overflow-x-auto pb-2 px-1">
                        {localMediaUrls.map((url, idx) => (
                            <div key={idx} onClick={() => setCurrentSlide(idx)} className={`relative w-16 h-16 shrink-0 rounded-md overflow-hidden cursor-pointer border-2 transition-all ${currentSlide === idx ? 'border-blue-500 ring-2 ring-blue-200' : 'border-slate-200 opacity-70 hover:opacity-100'}`}>
                                {url ? <img src={url} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-slate-100 flex items-center justify-center"><ImageIcon className="h-4 w-4 text-slate-300" /></div>}
                                {localMediaUrls.length > 1 && <button onClick={(e) => removeSlide(e, idx)} className="absolute top-0 right-0 bg-red-500 text-white p-0.5 opacity-0 hover:opacity-100 transition-opacity"><Trash2 className="h-3 w-3" /></button>}
                                <div className="absolute bottom-0 left-0 bg-black/50 text-white text-[8px] px-1">{idx + 1}</div>
                            </div>
                        ))}
                        <button onClick={addSlide} className="w-16 h-16 shrink-0 rounded-md border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 hover:text-blue-500 hover:border-blue-400 hover:bg-blue-50 transition-all"><Plus className="h-5 w-5" /></button>
                    </div>

                    {/* Prompt Editor */}
                    <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
                        <div className="flex justify-between mb-2">
                            <label className="text-[10px] font-bold text-violet-600 uppercase flex items-center gap-1">
                                <Sparkles className="h-3 w-3" /> Prompt Immagine (AI) - Slide {currentSlide + 1}
                            </label>
                            {/* Tasto Rigenera Immagine */}
                            <Button 
                                size="sm" 
                                variant="ghost" 
                                className="h-5 text-xs text-violet-600 hover:bg-violet-50"
                                onClick={handleImageGen}
                                disabled={generatingImg}
                            >
                                {generatingImg ? "Sto generando..." : "Rigenera Immagine"}
                            </Button>
                        </div>
                        <Textarea 
                            value={localPrompt} 
                            onChange={(e) => setLocalPrompt(e.target.value)} 
                            className="text-xs bg-slate-50 min-h-[60px] border-slate-200 focus:bg-white transition-colors"
                            placeholder="Descrivi l'immagine per l'AI..."
                        />
                    </div>
                </div>

                {/* Copy Editor */}
                <div className="space-y-2">
                    <label className="text-xs font-bold uppercase text-slate-500 px-1">Copy / Didascalia</label>
                    <Textarea 
                        value={localCopy} 
                        onChange={(e) => setLocalCopy(e.target.value)} 
                        className="min-h-[200px] text-sm leading-relaxed p-4 font-sans border-slate-200 shadow-sm focus:border-blue-300"
                        placeholder="Scrivi il testo del post..."
                    />
                </div>

            </div>
        </div>

      </SheetContent>
    </Sheet>
  )
}