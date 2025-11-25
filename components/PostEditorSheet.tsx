"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Textarea } from "./ui/textarea"
import { Badge } from "./ui/badge"
// IMPORTANTE: Aggiunti SheetTitle e SheetDescription agli import
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "./ui/sheet"
import { ScrollArea } from "./ui/scroll-area"
import { Send, Bot, User, Sparkles, RefreshCw, Loader2 } from "lucide-react"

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

  const [localCopy, setLocalCopy] = useState("")
  const [localPrompt, setLocalPrompt] = useState("")
  const [localMediaUrl, setLocalMediaUrl] = useState("")

  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (post) {
      setLocalCopy(post.copy_text || "")
      setLocalPrompt(post.media_prompt || "")
      const img = Array.isArray(post.media_urls) && post.media_urls.length > 0 
        ? post.media_urls[0] 
        : (post.media_url || "")
      setLocalMediaUrl(img)
      
      setMessages([
        { role: 'model', content: `Sto modificando il post per ${post.channel}. Come posso aiutarti a migliorarlo?` }
      ])
    }
  }, [post])

  useEffect(() => {
    if (scrollRef.current) {
        scrollRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [messages])

  if (!post) return null

  async function handleSend() {
    if (!input.trim()) return
    const userMsg = { role: 'user', content: input }
    setMessages(prev => [...prev, userMsg])
    setInput("")
    setLoadingChat(true)

    try {
      const response = await fetch("/api/post-editor-chat", {
        method: "POST",
        body: JSON.stringify({
          messages: [...messages, userMsg],
          currentPost: { ...post, copy_text: localCopy, media_prompt: localPrompt }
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
    const newUrl = await onGenerateImage(post.id, localPrompt)
    if (newUrl) setLocalMediaUrl(newUrl)
    setGeneratingImg(false)
  }

  async function handleSave() {
    setSaving(true)
    await onSave(post.id, { 
        copy_text: localCopy, 
        media_prompt: localPrompt,
    })
    setSaving(false)
    onClose()
  }

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-[1000px] p-0 flex flex-row overflow-hidden gap-0">
        
        {/* FIX ACCESSIBILITÀ: Titolo e Descrizione nascosti per screen reader ma presenti nel DOM */}
        <div className="sr-only">
            <SheetTitle>Editor Post: {post.channel}</SheetTitle>
            <SheetDescription>Modifica il copy e genera immagini per questo post.</SheetDescription>
        </div>
        
        {/* COLONNA SINISTRA: CHAT (40%) */}
        <div className="w-[40%] flex flex-col border-r bg-slate-50 h-full">
            <div className="p-4 border-b bg-white font-semibold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-600" /> Editor Assistant
            </div>
            
            <ScrollArea className="flex-1 p-4">
                <div className="space-y-4">
                    {messages.map((m, i) => (
                        <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${m.role === 'user' ? 'bg-slate-200' : 'bg-violet-100 text-violet-600'}`}>
                                {m.role === 'user' ? <User className="h-3 w-3" /> : <Bot className="h-3 w-3" />}
                            </div>
                            <div className={`p-3 rounded-xl text-sm ${m.role === 'user' ? 'bg-white border shadow-sm' : 'bg-violet-50 text-violet-900'}`}>
                                {m.content}
                            </div>
                        </div>
                    ))}
                    {loadingChat && <div className="text-xs text-slate-400 p-2">Sta scrivendo...</div>}
                    <div ref={scrollRef} />
                </div>
            </ScrollArea>

            <div className="p-4 border-t bg-white">
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); handleSend(); }}>
                    <Input value={input} onChange={e => setInput(e.target.value)} placeholder="Chiedi modifiche..." className="flex-1" />
                    <Button type="submit" size="icon" disabled={loadingChat}><Send className="h-4 w-4" /></Button>
                </form>
            </div>
        </div>

        {/* COLONNA DESTRA: PREVIEW (60%) */}
        <div className="w-[60%] flex flex-col h-full bg-white">
            <div className="p-4 border-b flex justify-between items-center">
                <h2 className="font-bold text-lg">Modifica Post</h2>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={onClose}>Annulla</Button>
                    <Button onClick={handleSave} disabled={saving} className="bg-blue-600 text-white">
                        {saving ? "Salvataggio..." : "Salva Modifiche"}
                    </Button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {/* Preview Immagine */}
                <div className="space-y-2">
                    <div className="flex justify-between items-center">
                        <label className="text-xs font-bold uppercase text-slate-500">Visual</label>
                        <Badge variant="outline" className="text-[10px]">{post.post_type}</Badge>
                    </div>
                    
                    <div className="aspect-square bg-slate-100 rounded-lg overflow-hidden border relative group">
                        {localMediaUrl ? (
                            <img src={localMediaUrl} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400">Nessuna immagine</div>
                        )}
                        
                        {/* Overlay Actions */}
                        <div className="absolute bottom-4 right-4 flex gap-2">
                            <Button size="sm" variant="secondary" className="shadow-lg" onClick={handleImageGen} disabled={generatingImg}>
                                {generatingImg ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
                                {localMediaUrl ? "Rigenera" : "Genera"}
                            </Button>
                        </div>
                    </div>

                    {/* Prompt Editor */}
                    <div className="bg-violet-50 p-3 rounded-md border border-violet-100">
                        <label className="text-xs font-bold text-violet-600 mb-1 block">Prompt Immagine (AI)</label>
                        <Textarea 
                            value={localPrompt} 
                            onChange={(e) => setLocalPrompt(e.target.value)} 
                            className="text-xs bg-white min-h-[60px]"
                            placeholder="Descrivi l'immagine..."
                        />
                    </div>
                </div>

                {/* Copy Editor */}
                <div className="space-y-2">
                    <label className="text-xs font-bold uppercase text-slate-500">Copy / Didascalia</label>
                    <Textarea 
                        value={localCopy} 
                        onChange={(e) => setLocalCopy(e.target.value)} 
                        className="min-h-[200px] text-sm leading-relaxed p-4"
                        placeholder="Scrivi il testo del post..."
                    />
                </div>

            </div>
        </div>

      </SheetContent>
    </Sheet>
  )
}