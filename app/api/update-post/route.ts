import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    const { postId, ...updates } = await req.json();

    // 1. Recupera lo stato attuale PRIMA della modifica
    const { data: currentPost } = await supabase.from('social_posts').select('*').eq('id', postId).single();

    if (!currentPost) throw new Error("Post non trovato");

    // 2. Crea snapshot COMPLETO per la cronologia
    const historyEntry = {
        timestamp: new Date().toISOString(),
        copy_text: currentPost.copy_text,
        media_prompt: currentPost.media_prompt,
        media_urls: currentPost.media_urls, // <--- ORA SALVIAMO ANCHE LE IMMAGINI
        post_type: currentPost.post_type,   // <--- E IL FORMATO
        channel: currentPost.channel,
        reason: "Modifica manuale"
    };

    // 3. Gestione array history (Max 10 versioni)
    const currentHistory = Array.isArray(currentPost.edit_history) ? currentPost.edit_history : [];
    const newHistory = [historyEntry, ...currentHistory].slice(0, 10);

    const finalUpdates = {
        ...updates,
        updated_at: new Date().toISOString(),
        edit_history: newHistory
    };

    // 4. Aggiornamento e restituzione del nuovo stato
    const { data: updatedPost, error } = await supabase
        .from('social_posts')
        .update(finalUpdates)
        .eq('id', postId)
        .select()
        .single();

    if (error) throw error;

    return NextResponse.json({ success: true, post: updatedPost });

  } catch (error: any) {
    console.error("Update Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}