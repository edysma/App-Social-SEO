"use client"

import { useEffect, useState } from "react"
import { supabase } from "../lib/supabaseClient"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import { Textarea } from "./ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Loader2, Save, Plus, X, Palette, Type, Ban, ShoppingBag } from "lucide-react"
import { Badge } from "./ui/badge"

interface BrandKitTabProps {
  clientId: string
}

export function BrandKitTab({ clientId }: BrandKitTabProps) {
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  
  // Dati
  const [toneOfVoice, setToneOfVoice] = useState("")
  const [targetAudience, setTargetAudience] = useState("")
  const [hashtags, setHashtags] = useState("")
  
  // Nuovi Campi Avanzati
  const [visualStyle, setVisualStyle] = useState("")
  const [productInfo, setProductInfo] = useState("")
  
  // Liste dinamiche
  const [colors, setColors] = useState<string[]>([])
  const [newColor, setNewColor] = useState("#000000")
  
  const [negativeRules, setNegativeRules] = useState<string[]>([])
  const [newRule, setNewRule] = useState("")
  
  const [goldenSamples, setGoldenSamples] = useState<string[]>([])
  const [newSample, setNewSample] = useState("")

  // Caricamento
  useEffect(() => {
    async function loadBrandKit() {
      const { data, error } = await supabase
        .from('brand_kits')
        .select('*')
        .eq('client_id', clientId)
        .single()

      if (data) {
        setToneOfVoice(data.tone_of_voice || "")
        setTargetAudience(data.target_audience || "")
        setHashtags(typeof data.hashtag_sets === 'string' ? data.hashtag_sets : JSON.stringify(data.hashtag_sets || ""))
        
        setVisualStyle(data.visual_style || "")
        setProductInfo(data.product_info || "")
        setColors(data.color_palette || [])
        setNegativeRules(data.negative_rules || [])
        setGoldenSamples(data.golden_samples || [])
      }
      setFetching(false)
    }
    loadBrandKit()
  }, [clientId])

  // Salvataggio
  async function handleSave() {
    setLoading(true)
    const payload = {
      client_id: clientId,
      tone_of_voice: toneOfVoice,
      target_audience: targetAudience,
      hashtag_sets: hashtags,
      // Nuovi campi
      visual_style: visualStyle,
      product_info: productInfo,
      color_palette: colors,
      negative_rules: negativeRules,
      golden_samples: goldenSamples
    }

    const { error } = await supabase.from('brand_kits').upsert(payload)
    setLoading(false)

    if (error) alert("Errore salvataggio: " + error.message)
    else alert("Brand Kit aggiornato con successo!")
  }

  // Helper per liste
  const addColor = () => { if(newColor && !colors.includes(newColor)) { setColors([...colors, newColor]); } }
  const removeColor = (c: string) => setColors(colors.filter(x => x !== c))

  const addRule = () => { if(newRule) { setNegativeRules([...negativeRules, newRule]); setNewRule("") } }
  const removeRule = (r: string) => setNegativeRules(negativeRules.filter(x => x !== r))

  const addSample = () => { if(newSample) { setGoldenSamples([...goldenSamples, newSample]); setNewSample("") } }
  const removeSample = (s: string) => setGoldenSamples(goldenSamples.filter(x => x !== s))

  if (fetching) return <div className="p-8 flex justify-center"><Loader2 className="animate-spin" /></div>

  return (
    <div className="space-y-6">
      
      <div className="flex justify-between items-center">
        <div>
            <h2 className="text-2xl font-bold text-slate-900">Brand Kit</h2>
            <p className="text-slate-500">Configura il cervello dell'AI per questo cliente.</p>
        </div>
        <Button onClick={handleSave} disabled={loading} className="bg-slate-900 text-white">
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salva Modifiche
        </Button>
      </div>

      <Tabs defaultValue="voice" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="voice" className="gap-2"><Type className="h-4 w-4"/> Identità Verbale</TabsTrigger>
          <TabsTrigger value="visual" className="gap-2"><Palette className="h-4 w-4"/> Identità Visiva</TabsTrigger>
          <TabsTrigger value="rules" className="gap-2"><Ban className="h-4 w-4"/> Regole & Divieti</TabsTrigger>
          <TabsTrigger value="knowledge" className="gap-2"><ShoppingBag className="h-4 w-4"/> Conoscenza</TabsTrigger>
        </TabsList>

        {/* TAB 1: IDENTITÀ VERBALE */}
        <TabsContent value="voice" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
                <CardTitle>Tono di Voce & Target</CardTitle>
                <CardDescription>Come parla il brand e a chi si rivolge.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label>Tono di Voce</Label>
                        <Textarea value={toneOfVoice} onChange={e => setToneOfVoice(e.target.value)} placeholder="Es. Amichevole, professionale, ironico..." className="min-h-[100px]" />
                    </div>
                    <div className="space-y-2">
                        <Label>Target Audience</Label>
                        <Textarea value={targetAudience} onChange={e => setTargetAudience(e.target.value)} placeholder="Es. Gen Z, Professionisti..." className="min-h-[100px]" />
                    </div>
                </div>
                <div className="space-y-2">
                    <Label>Hashtag Standard</Label>
                    <Input value={hashtags} onChange={e => setHashtags(e.target.value)} placeholder="#Brand #Settore..." />
                </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
                <CardTitle>Golden Samples (Esempi Perfetti)</CardTitle>
                <CardDescription>Incolla qui dei post passati scritti bene. L'AI ne copierà lo stile.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex gap-2">
                    <Textarea value={newSample} onChange={e => setNewSample(e.target.value)} placeholder="Incolla qui il testo di un post..." className="flex-1" />
                    <Button onClick={addSample} variant="outline"><Plus className="h-4 w-4" /></Button>
                </div>
                <div className="grid grid-cols-1 gap-2">
                    {goldenSamples.map((sample, idx) => (
                        <div key={idx} className="bg-slate-50 p-3 rounded border flex justify-between items-start text-sm italic text-slate-600">
                            "{sample.substring(0, 100)}..."
                            <button onClick={() => removeSample(sample)} className="text-red-400 hover:text-red-600"><X className="h-4 w-4" /></button>
                        </div>
                    ))}
                </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: IDENTITÀ VISIVA */}
        <TabsContent value="visual" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
                <CardTitle>Stile Fotografico & Colori</CardTitle>
                <CardDescription>Guida per la generazione immagini (NanoBanana).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="space-y-2">
                    <Label>Descrizione Stile Visivo</Label>
                    <Textarea value={visualStyle} onChange={e => setVisualStyle(e.target.value)} placeholder="Es. Minimalista, luminoso, sfondo bianco, colori pastello, niente persone..." className="min-h-[100px]" />
                </div>
                
                <div className="space-y-2">
                    <Label>Palette Colori</Label>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                            <input type="color" value={newColor} onChange={e => setNewColor(e.target.value)} className="h-10 w-10 cursor-pointer border-0 rounded" />
                            <Button onClick={addColor} variant="outline" size="sm">Aggiungi</Button>
                        </div>
                        <div className="flex gap-2 flex-wrap">
                            {colors.map((c, idx) => (
                                <Badge key={idx} style={{ backgroundColor: c }} className="h-8 px-3 text-white border border-white/20 shadow-sm flex gap-2 hover:opacity-90 cursor-default">
                                    {c} <button onClick={() => removeColor(c)}><X className="h-3 w-3" /></button>
                                </Badge>
                            ))}
                        </div>
                    </div>
                </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: REGOLE NEGATIVE */}
        <TabsContent value="rules" className="space-y-4 mt-4">
           <Card>
            <CardHeader>
                <CardTitle>Cosa NON fare</CardTitle>
                <CardDescription>Istruisci l'AI su cosa evitare assolutamente.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex gap-2">
                    <Input value={newRule} onChange={e => setNewRule(e.target.value)} placeholder="Es. Non usare la parola 'leader', non usare emoji tristi..." />
                    <Button onClick={addRule} variant="outline"><Plus className="h-4 w-4" /></Button>
                </div>
                <div className="flex flex-wrap gap-2">
                    {negativeRules.map((rule, idx) => (
                        <Badge key={idx} variant="destructive" className="flex gap-2 py-1 px-3">
                            {rule} <button onClick={() => removeRule(rule)}><X className="h-3 w-3" /></button>
                        </Badge>
                    ))}
                </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: CONOSCENZA */}
        <TabsContent value="knowledge" className="space-y-4 mt-4">
           <Card>
            <CardHeader>
                <CardTitle>Informazioni Prodotti/Servizi</CardTitle>
                <CardDescription>Incolla qui descrizioni, link o dettagli tecnici.</CardDescription>
            </CardHeader>
            <CardContent>
                <Textarea value={productInfo} onChange={e => setProductInfo(e.target.value)} placeholder="Incolla qui le info sui prodotti..." className="min-h-[300px]" />
            </CardContent>
          </Card>
        </TabsContent>

      </Tabs>
    </div>
  )
}