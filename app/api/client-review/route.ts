import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    const { action, postId, status, feedback, pedId } = await req.json();

    // CASO 1: Aggiornamento Singolo Post (Approva/Rifiuta)
    if (!action || action === 'update_post') {
        const { error } = await supabase
          .from('social_posts')
          .update({ 
            status: status,
            client_feedback: feedback 
          })
          .eq('id', postId);

        if (error) throw error;
        return NextResponse.json({ success: true });
    }

    // CASO 2: Completamento Revisione (Aggiorna stato PED)
    if (action === 'complete_review') {
        // Controlliamo se ci sono post rifiutati per decidere lo stato del PED
        const { data: posts, error: fetchError } = await supabase
            .from('social_posts')
            .select('status')
            .eq('ped_id', pedId);
        
        if (fetchError) throw fetchError;

        const hasRejections = posts.some(p => p.status === 'changes_requested');
        const newPedStatus = hasRejections ? 'changes_requested' : 'approved';

        const { error: updateError } = await supabase
            .from('peds')
            .update({ status: newPedStatus })
            .eq('id', pedId);

        if (updateError) throw updateError;

        return NextResponse.json({ success: true, newStatus: newPedStatus });
    }

    return NextResponse.json({ error: "Azione non valida" }, { status: 400 });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}