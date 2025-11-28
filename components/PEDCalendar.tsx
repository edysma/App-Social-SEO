"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Instagram, Facebook, Linkedin, Video, Share2, Image as ImageIcon, PlayCircle } from "lucide-react"

interface PEDCalendarProps {
  posts: any[]
  onPostClick: (post: any) => void
  onDateChange: (postId: string, newDate: string) => void
}

export function PEDCalendar({ posts, onPostClick, onDateChange }: PEDCalendarProps) {
  const [currentDate, setCurrentDate] = useState(() => {
      // Auto-Jump al mese del primo post se esiste
      return posts.length > 0 && posts[0].scheduled_at 
        ? new Date(posts[0].scheduled_at) 
        : new Date();
  })

  // Helper date
  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate()
  
  const getFirstDayOfMonth = (year: number, month: number) => {
      const day = new Date(year, month, 1).getDay()
      return day === 0 ? 6 : day - 1
  }

  const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))
  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const daysInMonth = getDaysInMonth(year, month)
  const firstDayIndex = getFirstDayOfMonth(year, month)
  
  const days = []
  for (let i = 0; i < firstDayIndex; i++) days.push(null)
  for (let i = 1; i <= daysInMonth; i++) days.push(i)

  const getChannelIcon = (channel: string) => {
    switch(channel?.toLowerCase()) {
      case 'instagram': return <Instagram className="h-3 w-3" />
      case 'facebook': return <Facebook className="h-3 w-3" />
      case 'linkedin': return <Linkedin className="h-3 w-3" />
      case 'tiktok': return <Video className="h-3 w-3" />
      default: return <Share2 className="h-3 w-3" />
    }
  }

  // Colori Canali per il bordo/sfondo
  const getChannelStyle = (channel: string) => {
    switch(channel?.toLowerCase()) {
      case 'instagram': return "border-pink-200 bg-pink-50 text-pink-700"
      case 'facebook': return "border-blue-200 bg-blue-50 text-blue-700"
      case 'linkedin': return "border-sky-200 bg-sky-50 text-sky-700"
      case 'tiktok': return "border-slate-300 bg-slate-100 text-slate-700"
      default: return "border-slate-200 bg-white text-slate-600"
    }
  }

  // --- DRAG & DROP ---
  const handleDragStart = (e: React.DragEvent, postId: string) => {
      e.dataTransfer.setData("postId", postId)
      e.dataTransfer.effectAllowed = "move"
  }

  const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = "move"
  }

  const handleDrop = (e: React.DragEvent, day: number) => {
      e.preventDefault()
      const postId = e.dataTransfer.getData("postId")
      if (postId && day) {
          const newDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          onDateChange(postId, newDateStr)
      }
  }

  return (
    <div className="space-y-4 h-full flex flex-col select-none">
      
      {/* Header */}
      <div className="flex items-center justify-between bg-white p-4 rounded-lg border shadow-sm">
        <h2 className="text-lg font-bold capitalize text-slate-800">
            {currentDate.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}
        </h2>
        <div className="flex gap-2">
            <Button variant="outline" size="icon" onClick={prevMonth}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" onClick={nextMonth}><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>

      {/* Griglia */}
      <div className="flex-1 bg-white rounded-lg border shadow-sm overflow-hidden flex flex-col min-h-[600px]">
        <div className="grid grid-cols-7 border-b bg-slate-50">
            {['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map(d => (
                <div key={d} className="p-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wider">{d}</div>
            ))}
        </div>

        <div className="grid grid-cols-7 flex-1 auto-rows-fr">
            {days.map((day, idx) => {
                if (!day) return <div key={idx} className="bg-slate-50/30 border-b border-r min-h-[100px]" />
                
                // Filtro data con normalizzazione UTC/Locale
                const currentGridDate = new Date(year, month, day);
                const dayPosts = posts.filter(p => {
                    if (!p.scheduled_at) return false;
                    const postDate = new Date(p.scheduled_at);
                    return postDate.toLocaleDateString('en-CA') === currentGridDate.toLocaleDateString('en-CA');
                })
                
                const isToday = new Date().toLocaleDateString('en-CA') === currentGridDate.toLocaleDateString('en-CA');

                return (
                    <div 
                        key={idx} 
                        className={`border-b border-r p-2 min-h-[100px] transition-colors relative group ${isToday ? 'bg-blue-50/30' : 'hover:bg-slate-50'}`}
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, day)}
                    >
                        <span className={`text-xs font-bold mb-2 block w-6 h-6 rounded-full flex items-center justify-center ${isToday ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>
                            {day}
                        </span>
                        
                        <div className="flex flex-col gap-1.5">
                            {dayPosts.map(post => {
                                // Recupero immagine principale
                                const mainImage = Array.isArray(post.media_urls) && post.media_urls.length > 0 ? post.media_urls[0] : post.media_url;
                                const isVideo = mainImage?.endsWith('.mp4') || post.post_type?.toLowerCase().includes('video');

                                return (
                                <div 
                                    key={post.id}
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, post.id)}
                                    onClick={() => onPostClick(post)}
                                    className={`cursor-move flex items-center gap-2 p-1.5 rounded-md border shadow-sm bg-white hover:shadow-md transition-all active:opacity-70 group/card overflow-hidden ${getChannelStyle(post.channel)}`}
                                >
                                    {/* Miniatura Sinistra */}
                                    <div className="w-8 h-8 rounded shrink-0 bg-slate-100 flex items-center justify-center overflow-hidden border border-black/5 relative">
                                        {mainImage ? (
                                            isVideo ? (
                                                <div className="w-full h-full bg-slate-800 flex items-center justify-center"><PlayCircle className="w-4 h-4 text-white" /></div>
                                            ) : (
                                                <img src={mainImage} className="w-full h-full object-cover" alt="Thumb" />
                                            )
                                        ) : (
                                            <ImageIcon className="w-4 h-4 text-slate-300" />
                                        )}
                                    </div>

                                    {/* Info Destra */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-1 text-[10px] font-bold opacity-80 mb-0.5">
                                            {getChannelIcon(post.channel)}
                                            <span className="truncate capitalize">{post.post_type}</span>
                                        </div>
                                        <div className="text-[9px] text-slate-500 truncate leading-tight">
                                            {post.copy_text || "Senza testo..."}
                                        </div>
                                    </div>
                                </div>
                            )})}
                        </div>
                    </div>
                )
            })}
        </div>
      </div>
    </div>
  )
}