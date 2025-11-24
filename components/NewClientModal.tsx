"use client"

import { useState } from "react"
// Percorso corretto: esce da components (..) ed entra in lib
import { supabase } from "../lib/supabaseClient" 
// Percorso corretto: entra nella cartella ui per trovare i componenti
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog"
import { Loader2 } from "lucide-react"

export function NewClientModal() {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [name, setName] = useState("")
  const [website, setWebsite] = useState("")

  async function handleSave() {
    if (!name) return 

    setLoading(true)

    const { error } = await supabase
      .from('clients')
      .insert([
        { name: name, website: website }
      ])

    setLoading(false)

    if (error) {
      alert("Errore nel salvataggio: " + error.message)
    } else {
      setOpen(false)
      setName("")
      setWebsite("")
      alert("Cliente creato con successo!")
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>+ Nuovo Cliente</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Aggiungi Cliente</DialogTitle>
          <DialogDescription>
            Crea una nuova scheda cliente per iniziare a gestire il PED.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="name" className="text-right">
              Nome
            </Label>
            <Input
              id="name"
              placeholder="Es. Pizzeria Da Mario"
              className="col-span-3"
              value={name}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="website" className="text-right">
              Sito Web
            </Label>
            <Input
              id="website"
              placeholder="www.pizzeria.it"
              className="col-span-3"
              value={website}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWebsite(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleSave} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salva Cliente
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}