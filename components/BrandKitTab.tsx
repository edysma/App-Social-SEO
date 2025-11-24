"use client"

import { useEffect, useState } from "react"
import { supabase } from "../lib/supabaseClient"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import { Textarea } from "./ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card"
import { Loader2, Save } from "lucide-react"

// Props: questo componente riceve l'ID del cliente dal genitore
interface BrandKitTabProps {
  clientId: string
}

export function BrandKitTab({ clientId }: BrandKitTabProps) {
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  
  // I dati del form
  const [toneOfVoice, setToneOfVoice] = useState("")
  const [targetAudience, setTargetAudience] = useState("")
  const [hashtags, setHashtags] = useState("") // Per ora testo semplice, poi lo evolveremo

  // 1. Carica i dati all'avvio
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
        // Gestione semplificata hashtag per ora
        setHashtags(data.hashtag_sets ? JSON.stringify(data.hashtag_sets) : "")
      }
      setFetching(false)
    }

    loadBrandKit()
  }, [clientId])

  // 2. Salva i dati
  async function handleSave() {
    setLoading(true)

    const payload = {
      client_id: clientId,
      tone_of_voice: toneOfVoice,
      target_audience: targetAudience,
      // Trucco per salvare gli hashtag (in futuro faremo gestione avanzata JSON)
      hashtag_sets: hashtags 
    }

    // Upsert = Se esiste aggiorna, se non esiste crea
    const { error } = await supabase
      .from('brand_kits')
      .upsert(payload)

    setLoading(false)

    if (error) {
      alert("Errore salvataggio: " + error.message)
    } else {
      alert("Brand Kit salvato! Ora l'AI saprà come scrivere.")
    }
  }

  if (fetching) return <div className="p-8">Caricamento Brain...</div>

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Identità del Brand</CardTitle>
          <CardDescription>
            Queste informazioni verranno usate dall'AI per generare contenuti coerenti.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          
          <div className="space-y-2">
            <Label htmlFor="tov">Tono di Voce</Label>
            <Textarea 
              id="tov" 
              placeholder="Es. Amichevole, professionale, ironico, usa molte emoji..." 
              rows={4}
              value={toneOfVoice}
              onChange={(e) => setToneOfVoice(e.target.value)}
            />
            <p className="text-xs text-slate-500">Descrivi come deve "parlare" il brand nei post.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="target">Target Audience</Label>
            <Textarea 
              id="target" 
              placeholder="Es. Donne tra i 25 e 40 anni appassionate di fitness..." 
              rows={3}
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="hashtags">Hashtag Standard (Opzionale)</Label>
            <Input 
              id="hashtags" 
              placeholder="#BrandName #Settore #Keyword" 
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
            />
          </div>

          <div className="pt-4 flex justify-end">
            <Button onClick={handleSave} disabled={loading} className="w-full sm:w-auto">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <Save className="mr-2 h-4 w-4" />
              Salva Brand Kit
            </Button>
          </div>

        </CardContent>
      </Card>
    </div>
  )
}