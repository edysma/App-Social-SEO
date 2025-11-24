"use client"

import { useEffect, useState } from "react"
import Link from "next/link" // <--- Importante per la navigazione
import { supabase } from "../lib/supabaseClient"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "./ui/card"
import { Button } from "./ui/button"
import { ExternalLink, Loader2 } from "lucide-react"

type Client = {
  id: string
  name: string
  website: string
  created_at: string
}

export function ClientList() {
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)

  async function fetchClients() {
    setLoading(true)
    const { data, error } = await supabase
      .from('clients')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error("Errore download:", error)
    } else {
      setClients(data || [])
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchClients()
  }, [])

  if (loading) {
    return <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>
  }

  if (clients.length === 0) {
    return (
      <div className="text-center p-8 border rounded-lg bg-slate-50 text-slate-500">
        Non hai ancora clienti. Clicca su "+ Nuovo Cliente" in alto.
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {clients.map((client) => (
        // Avvolgiamo tutto nel Link dinamico
        <Link href={`/client/${client.id}`} key={client.id}>
          <Card className="hover:shadow-md transition-shadow cursor-pointer border-slate-200 h-full">
            <CardHeader className="flex flex-row items-start justify-between pb-2">
              <div>
                <CardTitle className="text-lg font-bold text-slate-800">{client.name}</CardTitle>
                <CardDescription className="text-xs truncate max-w-[200px]">
                  {client.website || "Nessun sito web"}
                </CardDescription>
              </div>
              <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
                {client.name.substring(0, 1).toUpperCase()}
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex justify-between items-center mt-2">
                <span className="text-xs text-slate-400">
                  Data: {new Date(client.created_at).toLocaleDateString()}
                </span>
                <ExternalLink className="h-4 w-4 text-slate-400" />
              </div>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  )
}