import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    const { pedId } = await req.json();

    // 1. Cerchiamo il token attuale
    let { data: ped, error } = await supabase
      .from('peds')
      .select('share_token')
      .eq('id', pedId)
      .single();

    if (error) throw error;

    // 2. Se non esiste, lo creiamo
    if (!ped?.share_token) {
        const { data: updatedPed, error: updateError } = await supabase
            .from('peds')
            .update({ share_token: crypto.randomUUID() }) 
            .eq('id', pedId)
            .select('share_token')
            .single();
        
        if (updateError) throw updateError;
        ped = updatedPed;
    }

    // 3. Costruiamo il link (LOGICA SMART)
    let baseUrl = "";

    // Caso A: Variabile manuale (utile se comprerai un dominio tuo)
    if (process.env.NEXT_PUBLIC_APP_URL) {
        baseUrl = process.env.NEXT_PUBLIC_APP_URL;
    } 
    // Caso B: Vercel (lo imposta automaticamente lui)
    else if (process.env.VERCEL_URL) {
        baseUrl = `https://${process.env.VERCEL_URL}`;
    } 
    // Caso C: Sviluppo locale (Codespaces/Localhost)
    else {
        const host = req.headers.get('host');
        const protocol = process.env.NODE_ENV === 'development' ? 'http' : 'https';
        baseUrl = `${protocol}://${host}`;
    }
    
    // Pulizia slash finali
    baseUrl = baseUrl.replace(/\/$/, "");

    const shareLink = `${baseUrl}/share/${ped.share_token}`;

    return NextResponse.json({ success: true, link: shareLink });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}