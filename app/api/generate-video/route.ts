import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    const { postId, prompt, imageUrl } = await req.json();

    if (!prompt) throw new Error("Manca il prompt del video");

    // 1. RECUPERO CONFIGURAZIONE AI DAL DB (Centralizzata)
    // Cerchiamo il modello assegnato al task 'VIDEO'
    // Se non esiste nel DB o non è configurato, useremo il fallback 'veo-mock'
    const { data: route } = await supabase
        .from('ai_routing')
        .select('primary_model_id')
        .eq('task_name', 'VIDEO')
        .single();

    const modelId = route?.primary_model_id || 'veo-mock';
    
    console.log(`Generazione Video avviata. Task: VIDEO. Modello scelto: ${modelId}`);

    let videoUrl = "";

    // 2. LOGICA DI GENERAZIONE (Router interno per Video)
    // Quando avrai le chiavi Vertex AI, questo blocco gestirà la chiamata reale.
    if (modelId.toLowerCase().includes('veo') && !modelId.includes('mock')) {
        // --- RAMO VEO / VERTEX AI (Predisposizione Produzione) ---
        // TODO: Qui andrà inserito il codice @google-cloud/vertexai quando avrai il Service Account JSON.
        // Per ora, logghiamo l'intenzione e usiamo il mock per non rompere l'app.
        console.warn("⚠️ Rilevato modello Veo, ma credenziali Vertex non ancora configurate. Uso Mock di sicurezza.");
        videoUrl = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4";
    } else {
        // --- RAMO MOCK (Default) ---
        // Video sample stabile di Google (Chromecast) che funziona ovunque
        videoUrl = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4";
    }

    if (!videoUrl) throw new Error("Generazione video fallita (URL vuoto)");

    // 3. AGGIORNAMENTO DB (Aggiunta al carosello multimediale)
    const { data: post } = await supabase.from('social_posts').select('media_urls').eq('id', postId).single();
    const currentUrls = post?.media_urls || [];
    
    const updatedMediaList = [...currentUrls, videoUrl];

    const { error: dbError } = await supabase
      .from('social_posts')
      .update({ 
        media_urls: updatedMediaList,
        post_type: 'Reel/Video', // Forziamo il tipo se generiamo un video
        status: 'draft' 
      })
      .eq('id', postId);

    if (dbError) throw dbError;

    return NextResponse.json({ 
        success: true, 
        videoUrl: videoUrl, 
        mediaList: updatedMediaList 
    });

  } catch (error: any) {
    console.error("ERRORE GENERAZIONE VIDEO:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}