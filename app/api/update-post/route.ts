import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    const { postId, copyText, mediaPrompt } = await req.json();

    // Aggiorna il post nel database
    const { error } = await supabase
      .from('social_posts')
      .update({ 
        copy_text: copyText,
        media_prompt: mediaPrompt,
      })
      .eq('id', postId);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Errore salvataggio:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}