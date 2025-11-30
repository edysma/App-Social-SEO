import Link from "next/link"
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button" 
import { Users, LayoutDashboard, Settings, LogOut, FileText, CircuitBoard } from "lucide-react"
import { NewClientModal } from "../components/NewClientModal"
import { ClientList } from "../components/ClientList"

export default function AgencyDashboard() {
  return (
    <div className="flex h-screen bg-slate-50 text-slate-900">
      {/* SIDEBAR SINISTRA */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col">
        <div className="p-6 border-b border-slate-100">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            Agency Hub
          </h1>
          <p className="text-xs text-slate-500 mt-1">Super Admin</p>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          <Button variant="ghost" className="w-full justify-start gap-2 bg-slate-100 text-slate-900">
            <LayoutDashboard className="h-4 w-4" />
            Dashboard
          </Button>
          <Button variant="ghost" className="w-full justify-start gap-2 text-slate-600 hover:text-slate-900">
            <Users className="h-4 w-4" />
            Clienti & Team
          </Button>
          <Button variant="ghost" className="w-full justify-start gap-2 text-slate-600 hover:text-slate-900">
            <Settings className="h-4 w-4" />
            Impostazioni
          </Button>
          
          {/* SEZIONE ADMIN TOOLS */}
          <div className="pt-4 mt-4 border-t border-slate-100 space-y-2">
             <p className="px-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Admin Tools</p>
             
             {/* Link al Gateway AI */}
             <Link href="/admin/ai" className="w-full block">
                <Button variant="ghost" className="w-full justify-start gap-2 text-violet-600 hover:text-violet-700 hover:bg-violet-50">
                    <CircuitBoard className="h-4 w-4" />
                    AI Gateway
                </Button>
             </Link>

             {/* Link ai Log */}
             <Link href="/logs" className="w-full block">
                <Button variant="ghost" className="w-full justify-start gap-2 text-amber-600 hover:text-amber-700 hover:bg-amber-50">
                    <FileText className="h-4 w-4" />
                    Debug Logs
                </Button>
             </Link>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-100">
          <Button variant="outline" className="w-full gap-2 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-100">
            <LogOut className="h-4 w-4" />
            Esci
          </Button>
        </div>
      </aside>

      {/* CONTENUTO PRINCIPALE */}
      <main className="flex-1 overflow-y-auto">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8">
          <h2 className="text-xl font-semibold text-slate-800">Panoramica</h2>
          <NewClientModal />
        </header>

        <div className="p-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Clienti Attivi</CardDescription>
                <CardTitle className="text-4xl">12</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>PED in Corso</CardDescription>
                <CardTitle className="text-4xl text-blue-600">5</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Crediti AI Rimanenti</CardDescription>
                <CardTitle className="text-4xl text-green-600">850</CardTitle>
              </CardHeader>
            </Card>
          </div>

          <div className="space-y-4">
            <h3 className="text-lg font-medium text-slate-900">Clienti Recenti</h3>
            <ClientList />
          </div>
        </div>
      </main>
    </div>
  )
}