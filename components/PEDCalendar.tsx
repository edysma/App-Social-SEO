"use client"

import { useState } from "react"
import { Card } from "./ui/card"
import { Button } from "./ui/button"
import { Badge } from "./ui/badge"
import { ChevronLeft, ChevronRight, Instagram, Facebook, Linkedin, Video, Share2 } from "lucide-react"

interface PEDCalendarProps {
  posts: any[]
  onPostClick: (post: any) => void
}

export function PEDCalendar({ posts, onPostClick }: PEDCalendarProps) {
  // Data corrente del calendario (default: oggi)
  // Se ci sono post, idealmente dovremmo saltare al mese del primo post, ma iniziamo semplice
  const [currentDate, setCurrentDate] = useState(new Date())

  // Helper date
  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate()
  const getFirstDayOfMonth = (year: number, month: number) => {
      // 0 = Domenica, 1 = Lunedì... Noi vogliamo Lunedì come primo giorno (standard IT)
      const day = new Date(year, month, 1).getDay()
      return day === 0 ? 6 : day - 1
  }

  // Navigazione Mese
  const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))
  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))

  // Generazione Griglia
  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const daysInMonth = getDaysInMonth(year, month)
  const firstDayIndex = getFirstDayOfMonth(year, month)
  
  const days = []
  // Celle vuote pre-mese
  for (let i = 0; i < firstDayIndex; i++) {
      days.push(null)
  }
  // Giorni reali
  for (let i = 1; i <= daysInMonth; i++) {
      days.push(i)
  }

  // Helper Icone
  const getChannelIcon = (channel: string) => {
    switch(channel?.toLowerCase()) {
      case 'instagram': return <Instagram className="h-3 w-3 text-pink-600" />
      case 'facebook': return <Facebook className="h-3 w-3 text-blue-600" />
      case 'linkedin': return <Linkedin className="h-3 w-3 text-blue-700" />
      case 'tiktok': return <Video className="h-3 w-3 text-black" />
      default: return <Share2 className="h-3 w-3 text-slate-500" />
    }
  }

  // Colori canali per le pillole
  const getChannelColor = (channel: string) => {
    switch(channel?.toLowerCase()) {
      case 'instagram': return "bg-pink-50 border-pink-200 text-pink-700"
      case 'facebook': return "bg-blue-50 border-blue-200 text-blue-700"
      case 'linkedin': return "bg-sky-50 border-sky-200 text-sky-700"
      case 'tiktok': return "bg-slate-100 border-slate-200 text-slate-700"
      default: return "bg-slate-50 border-slate-200 text-slate-600"
    }
  }

  return (
    <div className="space-y-4 h-full flex flex-col">
      
      {/* Header Calendario */}
      <div className="flex items-center justify-between bg-white p-4 rounded-lg border shadow-sm">
        <h2 className="text-lg font-bold capitalize">
            {currentDate.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}
        </h2>
        <div className="flex gap-2">
            <Button variant="outline" size="icon" onClick={prevMonth}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" onClick={nextMonth}><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>

      {/* Griglia */}
      <div className="flex-1 bg-white rounded-lg border shadow-sm overflow-hidden flex flex-col">
        
        {/* Giorni Settimana */}
        <div className="grid grid-cols-7 border-b bg-slate-50">
            {['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map(d => (
                <div key={d} className="p-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    {d}
                </div>
            ))}
        </div>

        {/* Celle Giorni */}
        <div className="grid grid-cols-7 flex-1 auto-rows-fr">
            {days.map((day, idx) => {
                if (!day) return <div key={idx} className="bg-slate-50/30 border-b border-r min-h-[120px]" />
                
                // Trova post per questo giorno
                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                const dayPosts = posts.filter(p => p.scheduled_at === dateStr)

                return (
                    <div key={idx} className="border-b border-r p-2 min-h-[120px] hover:bg-slate-50 transition-colors relative group">
                        <span className={`text-xs font-bold mb-2 block ${new Date().toDateString() === new Date(year, month, day).toDateString() ? 'bg-blue-600 text-white w-6 h-6 rounded-full flex items-center justify-center' : 'text-slate-400'}`}>
                            {day}
                        </span>
                        
                        <div className="flex flex-col gap-1">
                            {dayPosts.map(post => (
                                <button 
                                    key={post.id}
                                    onClick={() => onPostClick(post)}
                                    className={`text-left text-[10px] p-1.5 rounded border flex items-center gap-1.5 hover:shadow-md transition-all w-full truncate ${getChannelColor(post.channel)}`}
                                >
                                    {getChannelIcon(post.channel)}
                                    <span className="truncate font-medium">{post.post_type}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )
            })}
        </div>
      </div>
    </div>
  )
}