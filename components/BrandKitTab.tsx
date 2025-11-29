"use client"

import { useEffect, useState, useRef } from "react"
import { supabase } from "@/lib/supabaseClient"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Loader2, Save, Plus, X, Palette, Type, Ban, ShoppingBag, Image as ImageIcon, UploadCloud, Trash2, Wand2, Globe, ScanSearch } from "lucide-react"
import { Badge } from "@/components/ui/badge"

interface BrandKitTabProps {
  clientId: string
}

export function BrandKitTab({ clientId }: BrandKitTabProps) {
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  
  // Dati Brand Kit
  const [toneOfVoice, setToneOfVoice] = useState("")
  const [targetAudience, setTargetAudience] = useState("")
  const [hashtags, setHashtags] = useState("")
  const [visualStyle, setVisualStyle] = useState("")
  const [productInfo, setProductInfo] = useState("")
  const [colors, setColors] = useState<string[]>([])
  const [newColor, setNewColor] = useState("#000000")
  const [negativeRules, setNegativeRules] = useState<string[]>([])
  const [newRule, setNewRule] = useState("")
  const [goldenSamples, setGoldenSamples] = useState<string[]>([])
  const [newSample, setNewSample] = useState("")

  // Dati Asset Bank
  const [assets, setAssets] = useState<any[]>([])
  const assetInputRef = useRef<HTMLInputElement>(null)

  // Dati Brand Scanner
  const [scanUrl, setScanUrl] = useState("")
  const [scanScreenshots, setScanScreenshots] = useState<string[]>([]) // URL temporanei
  const scanInputRef = useRef<HTMLInputElement>(null)

  // Caricamento Iniziale
  useEffect(() => {
    async function loadData() {
      const { data: kit } = await supabase.from('brand_kits').select('*').eq('client_id', clientId).single()
      if (kit) {
        setToneOfVoice(kit.tone_of_voice || "")
        setTargetAudience(kit.target_audience || "")
        setHashtags(typeof kit.hashtag_sets === 'string' ? kit.hashtag_sets : JSON.stringify(kit.hashtag_sets || ""))
        setVisualStyle(kit.visual_style || "")
        setProductInfo(kit.product_info || "")
        setColors(kit.color_palette || [])
        setNegativeRules(kit.negative_rules || [])
        setGoldenSamples(kit.golden_samples || [])
      }
      const { data: assetsData } = await supabase.from('brand_assets').select('*').eq('client_id', clientId).order('created_at', { ascending: false })
      setAssets(assetsData || [])
      setFetching(false)
    }
    loadData()
  }, [clientId])

  // --- BRAND SCANNER LOGIC ---
  
  // Upload screenshot temporanei per analisi
  const handleScanUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files; 
      if(!files || files.length === 0) return;

      // Carichiamo tutto su Supabase in una cartella temporanea (o la stessa media)
      const newUrls: string[] = [];
      
      for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const fileName = `temp_scan_${clientId}_${Date.now()}_${i}.png`;
          const { error } = await supabase.storage.from('generated-media').upload(fileName, file);
          if (!error) {
              const { data } = supabase.storage.from('generated-media').getPublicUrl(fileName);
              newUrls.push(data.publicUrl);
          }
      }
      setScanScreenshots(prev => [...prev, ...newUrls]);
      if(scanInputRef.current) scanInputRef.current.value = "";
  }

  // Esegui Analisi AI
  const runBrandAnalysis = async () => {
      if (!scanUrl && scanScreenshots.length === 0) {
          alert("Inserisci almeno un Sito Web o carica uno Screenshot.");
          return;
      }
      setAnalyzing(true);
      try {
          const response = await fetch("/api/analyze-brand", {
              method: "POST",
              body: JSON.stringify({ 
                  websiteUrl: scanUrl,
                  imageUrls: scanScreenshots
              })
          });
          
          const { success, data, error } = await response.json();
          
          if (success && data) {
              // Popola i campi con i dati dell'AI
              if (data.tone_of_voice) setToneOfVoice(data.tone_of_voice);
              if (data.target_audience) setTargetAudience(data.target_audience);
              if (data.visual_style) setVisualStyle(data.visual_style);
              if (data.product_info) setProductInfo(data.product_info);
              if (data.color_palette && Array.isArray(data.color_palette)) setColors(data.color_palette);
              if (data.negative_rules && Array.isArray(data.negative_rules)) setNegativeRules(data.negative_rules);
              if (data.golden_samples && Array.isArray(data.golden_samples)) setGoldenSamples(data.golden_samples);
              
              alert("Analisi completata! I campi sono stati pre-compilati.");
              // Pulisci screenshots temp
              setScanScreenshots([]);
              setScanUrl("");
          } else {
              alert("Errore analisi: " + error);
          }
      } catch (e) { alert("Errore di connessione"); }
      setAnalyzing(false);
  }

  // --- SAVE & ASSET LOGIC (Standard) ---
  async function handleSave() {
    setLoading(true)
    const payload = {
      client_id: clientId,
      tone_of_voice: toneOfVoice,
      target_audience: targetAudience,
      hashtag_sets: hashtags,
      visual_style: visualStyle,
      product_info: productInfo,
      color_palette: colors,
      negative_rules: negativeRules,
      golden_samples: goldenSamples
    }
    const { error } = await supabase.from('brand_kits').upsert(payload)
    setLoading(false)
    if (error) alert("Errore: " + error.message)
    else alert("Brand Kit salvato!")
  }

  const handleAssetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]; if(!file) return;
      try {
          const fileName = `brand_${clientId}_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '')}`
          const { error } = await supabase.storage.from('generated-media').upload(fileName, file)
          if(error) throw error
          const { data: publicUrl } = supabase.storage.from('generated-media').getPublicUrl(fileName)
          const { data: newAsset, error: dbError } = await supabase.from('brand_assets').insert([{ client_id: clientId, url: publicUrl.publicUrl, name: file.name, type: file.type.startsWith('video') ? 'video' : 'image' }]).select().single()
          if(dbError) throw dbError
          setAssets(prev => [newAsset, ...prev])
      } catch(err: any) { alert("Errore upload: " + err.message) }
      if (assetInputRef.current) assetInputRef.current.value = ""
  }
  const handleDeleteAsset = async (id: string) => { if(!confirm("Eliminare?")) return; await supabase.from('brand_assets').delete().eq('id', id); setAssets(prev => prev.filter(a => a.id !== id)) }

  // Helpers
  const addColor = () => { if(newColor && !colors.includes(newColor)) setColors([...colors, newColor]); }
  const removeColor = (c: string) => setColors(colors.filter(x => x !== c))
  const addRule = () => { if(newRule) { setNegativeRules([...negativeRules, newRule]); setNewRule("") } }
  const removeRule = (r: string) => setNegativeRules(negativeRules.filter(x => x !== r))
  const addSample = () => { if(newSample) { setGoldenSamples([...goldenSamples, newSample]); setNewSample("") } }
  const removeSample = (s: string) => setGoldenSamples(goldenSamples.filter(x => x !== s))

  if (fetching) return <div className="p-8 flex justify-center"><Loader2 className="animate-spin" /></div>

  return (
    <div className="space-y-6">
      
      {/* HEADER & SAVE */}
      <div className="flex justify-between items-center">
        <div><h2 className="text-2xl font-bold">Brand Kit</h2><p className="text-slate-500">Il cervello del brand.</p></div>
        <Button onClick={handleSave} disabled={loading} className="bg-slate-900 text-white">{loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salva Modifiche</Button>
      </div>

      {/* --- BRAND SCANNER (NUOVO) --- */}
      <Card className="bg-gradient-to-r from-violet-50 to-indigo-50 border-violet-100">
          <CardHeader className="pb-3">
              <CardTitle className="text-violet-900 flex items-center gap-2"><ScanSearch className="h-5 w-5"/> Brand Scanner AI</CardTitle>
              <CardDescription className="text-violet-700/80">Analizza automaticamente il brand da Sito Web e Screenshot dei Social per pre-compilare il kit.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                  <div>
                      <Label className="text-violet-900">Sito Web</Label>
                      <div className="flex items-center gap-2 mt-1.5">
                          <Globe className="h-4 w-4 text-violet-500" />
                          <Input value={scanUrl} onChange={e => setScanUrl(e.target.value)} placeholder="https://..." className="bg-white border-violet-200" />
                      </div>
                  </div>
                  <div>
                      <Label className="text-violet-900">Screenshot Social (Multipli)</Label>
                      <div className="flex items-center gap-2 mt-1.5">
                          <input type="file" multiple ref={scanInputRef} className="hidden" onChange={handleScanUpload} accept="image/*" />
                          <Button variant="outline" onClick={() => scanInputRef.current?.click()} className="bg-white border-violet-200 text-violet-700 w-full justify-start text-xs">
                              <UploadCloud className="mr-2 h-4 w-4"/> {scanScreenshots.length > 0 ? `${scanScreenshots.length} screen caricati` : "Carica Screen IG/LinkedIn"}
                          </Button>
                      </div>
                  </div>
              </div>
              
              {scanScreenshots.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                      {scanScreenshots.map((url, i) => (
                          <div key={i} className="h-10 w-10 relative shrink-0"><img src={url} className="h-full w-full object-cover rounded border border-violet-200" /><button onClick={() => setScanScreenshots(prev => prev.filter(u => u !== url))} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5"><X className="h-2 w-2"/></button></div>
                      ))}
                  </div>
              )}

              <Button onClick={runBrandAnalysis} disabled={analyzing} className="w-full bg-violet-600 hover:bg-violet-700 text-white">
                  {analyzing ? <><Loader2 className="animate-spin mr-2 h-4 w-4"/> Analisi in corso (circa 10-15s)...</> : <><Wand2 className="mr-2 h-4 w-4"/> Analizza e Compila Automaticamente</>}
              </Button>
          </CardContent>
      </Card>

      <Tabs defaultValue="voice" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="voice" className="gap-2"><Type className="h-4 w-4"/> Verbale</TabsTrigger>
          <TabsTrigger value="visual" className="gap-2"><Palette className="h-4 w-4"/> Visiva</TabsTrigger>
          <TabsTrigger value="assets" className="gap-2"><ImageIcon className="h-4 w-4"/> Asset Bank</TabsTrigger>
          <TabsTrigger value="rules" className="gap-2"><Ban className="h-4 w-4"/> Regole</TabsTrigger>
          <TabsTrigger value="knowledge" className="gap-2"><ShoppingBag className="h-4 w-4"/> Prodotti</TabsTrigger>
        </TabsList>

        <TabsContent value="voice" className="space-y-4 mt-4">
          <Card><CardHeader><CardTitle>Tono di Voce</CardTitle></CardHeader><CardContent className="space-y-4"><Textarea value={toneOfVoice} onChange={e => setToneOfVoice(e.target.value)} placeholder="Descrivi il tono..." /></CardContent></Card>
          <Card><CardHeader><CardTitle>Golden Samples</CardTitle></CardHeader><CardContent className="space-y-4"><div className="flex gap-2"><Textarea value={newSample} onChange={e => setNewSample(e.target.value)} className="flex-1" /><Button onClick={addSample}><Plus/></Button></div>{goldenSamples.map((s, i) => <div key={i} className="p-2 bg-slate-50 border flex justify-between text-xs italic">"{s.substring(0,80)}..." <X onClick={() => removeSample(s)} className="cursor-pointer h-4 w-4 text-red-400"/></div>)}</CardContent></Card>
        </TabsContent>

        <TabsContent value="visual" className="space-y-4 mt-4">
          <Card><CardHeader><CardTitle>Stile Visivo</CardTitle></CardHeader><CardContent><Textarea value={visualStyle} onChange={e => setVisualStyle(e.target.value)} placeholder="Stile foto..." /></CardContent></Card>
          <Card><CardHeader><CardTitle>Palette</CardTitle></CardHeader><CardContent className="space-y-2"><div className="flex items-center gap-2"><input type="color" value={newColor} onChange={e => setNewColor(e.target.value)} className="h-8 w-8 cursor-pointer"/><Button onClick={addColor} size="sm">Aggiungi</Button></div><div className="flex gap-2 flex-wrap">{colors.map((c, i) => <Badge key={i} style={{backgroundColor:c}} className="cursor-pointer text-white px-2 py-1" onClick={() => removeColor(c)}>{c}</Badge>)}</div></CardContent></Card>
        </TabsContent>

        <TabsContent value="assets" className="space-y-4 mt-4">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between"><div><CardTitle>Libreria Media</CardTitle><CardDescription>Loghi, foto prodotti e font.</CardDescription></div><div><input type="file" ref={assetInputRef} className="hidden" onChange={handleAssetUpload} accept="image/*,video/*" /><Button onClick={() => assetInputRef.current?.click()}><UploadCloud className="mr-2 h-4 w-4"/> Carica Asset</Button></div></CardHeader>
                <CardContent>{assets.length === 0 ? <p className="text-slate-400 text-center py-8">Nessun asset.</p> : <div className="grid grid-cols-4 gap-4">{assets.map(asset => (<div key={asset.id} className="group relative aspect-square border rounded-lg overflow-hidden bg-slate-100">{asset.type === 'video' ? <video src={asset.url} className="w-full h-full object-cover" /> : <img src={asset.url} className="w-full h-full object-cover" />}<div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2"><Button variant="destructive" size="icon" onClick={() => handleDeleteAsset(asset.id)}><Trash2 className="h-4 w-4"/></Button></div><div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] p-1 truncate">{asset.name}</div></div>))}</div>}</CardContent>
            </Card>
        </TabsContent>

        <TabsContent value="rules" className="space-y-4 mt-4">
            <Card><CardContent className="pt-6"><div className="flex gap-2"><Input value={newRule} onChange={e => setNewRule(e.target.value)} /><Button onClick={addRule}><Plus/></Button></div><div className="flex flex-wrap gap-2 mt-4">{negativeRules.map((r, i) => <Badge key={i} variant="destructive" onClick={() => removeRule(r)} className="cursor-pointer">{r}</Badge>)}</div></CardContent></Card>
        </TabsContent>

        <TabsContent value="knowledge" className="mt-4">
            <Card><CardContent className="pt-6"><Textarea value={productInfo} onChange={e => setProductInfo(e.target.value)} className="min-h-[300px]" placeholder="Dettagli prodotti..." /></CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}