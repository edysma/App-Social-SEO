import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    // Riceviamo TUTTI i parametri dal frontend
    const { postId, copyText, mediaPrompt, channel, postType, mediaUrls } = await req.json();

    // Costruiamo l'oggetto di aggiornamento dinamico
    // Inseriamo solo i campi che sono stati effettivamente passati (non undefined)
    const updates: any = {
        updated_at: new Date().toISOString(),
    };

    if (copyText !== undefined) updates.copy_text = copyText;
    if (mediaPrompt !== undefined) updates.media_prompt = mediaPrompt;
    
    // NUOVI CAMPI: Salviamo canale e formato
    if (channel !== undefined) updates.channel = channel;
    if (postType !== undefined) updates.post_type = postType;
    
    // NUOVI CAMPI: Salviamo l'array di immagini
    // IMPORTANTE: Scriviamo solo su 'media_urls' (la nuova colonna JSONB/Array)
    // Non tocchiamo 'media_url' per evitare l'errore "Column not found"
    if (mediaUrls !== undefined) {
        updates.media_urls = mediaUrls;
    }

    const { error } = await supabase
      .from('social_posts')
      .update(updates)
      .eq('id', postId);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Errore Update:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}