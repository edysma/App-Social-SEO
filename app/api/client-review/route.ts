import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Usiamo le chiavi pubbliche perché questa chiamata arriva dal browser del cliente
// (Ma in un'app vera dovremmo validare il token anche qui per sicurezza estrema)
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    const { postId, status, feedback } = await req.json();

    // Aggiorna lo stato del post
    const { error } = await supabase
      .from('social_posts')
      .update({ 
        status: status,
        client_feedback: feedback 
      })
      .eq('id', postId);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}