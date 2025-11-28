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
    
    // In un ambiente reale, qui chiameresti Google Vertex AI (Veo).
    // Dato che siamo in "predisposizione architetturale", simuliamo l'attesa e restituiamo un video reale.
    console.log(`Generazione Video Veo avviata. Mode: ${imageUrl ? 'Image-to-Video' : 'Text-to-Video'}`);

    // URL DI UN VIDEO SAMPLE STABILE (Google Storage)
    // Questo video funziona sicuramente e non viene bloccato dai browser.
    const mockVideoUrl = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4"; 
    
    // Recuperiamo l'array attuale
    const { data: post } = await supabase.from('social_posts').select('media_urls').eq('id', postId).single();
    const currentUrls = post?.media_urls || [];
    
    // Aggiungiamo il nuovo video
    const updatedMediaList = [...currentUrls, mockVideoUrl];

    const { error: dbError } = await supabase
      .from('social_posts')
      .update({ 
        media_urls: updatedMediaList,
        post_type: 'Reel/Video', // Aggiorniamo il tipo post per coerenza
        status: 'draft' 
      })
      .eq('id', postId);

    if (dbError) throw dbError;

    return NextResponse.json({ 
        success: true, 
        videoUrl: mockVideoUrl, 
        mediaList: updatedMediaList 
    });

  } catch (error: any) {
    console.error("ERRORE VEO:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}