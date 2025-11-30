import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { AIOrchestrator } from "@/lib/ai-orchestrator"; // Importa l'orchestrator

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// FUNZIONE DI PULIZIA JSON (Specifica per Array)
function cleanAndParseJSON(text: string) {
    try {
        // Rimuove markdown e spazi
        let cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
        
        // Cerca i confini dell'Array JSON
        const firstOpen = cleaned.indexOf('[');
        const lastClose = cleaned.lastIndexOf(']');
        
        if (firstOpen !== -1 && lastClose !== -1) {
            cleaned = cleaned.substring(firstOpen, lastClose + 1);
        }
        
        const parsed = JSON.parse(cleaned);
        if (!Array.isArray(parsed)) throw new Error("L'output non è un array");
        return parsed;
    } catch (error) {
        console.error("JSON Parse Error:", text);
        throw new Error("Formato risposta non valido (Atteso Array JSON)");
    }
}

export async function POST(req: Request) {
  try {
    // Riceviamo channelBreakdown e creativeBrief dal frontend
    const { pedId, channelBreakdown, creativeBrief } = await req.json();

    // 1. Recupera dati PED e BRAND KIT
    const { data: ped, error: pedError } = await supabase
      .from("peds")
      .select(`*, clients (*, brand_kits (*))`)
      .eq("id", pedId)
      .single();

    if (pedError || !ped) throw new Error("PED non trovato");

    const clientName = ped.clients.name;
    const objective = ped.objectives?.[0] || "Crescita";
    
    // Brand Kit Info
    const brandKit = ped.clients.brand_kits?.[0] || {};
    const tone = brandKit.tone_of_voice || "Professionale";
    const visualStyle = brandKit.visual_style || "Fotorealistico";
    const negativeRules = brandKit.negative_rules?.length ? `VIETATO: ${brandKit.negative_rules.join(", ")}` : "";
    const goldenSamples = brandKit.golden_samples?.length ? `ISPIRATI A: "${brandKit.golden_samples.join('"\n"')}"` : "";

    // Date
    const startDate = new Date(ped.start_date);
    const endDate = new Date(ped.end_date);

    // 2. COSTRUZIONE PROMPT BASATO SUL BREAKDOWN
    let requestDetails = "";
    let totalPostsCalculated = 0;

    if (channelBreakdown) {
        Object.entries(channelBreakdown).forEach(([channel, data]: any) => {
            if (data.active && data.count > 0) {
                const formats = data.formats && data.formats.length > 0 ? data.formats.join("/") : "Feed";
                requestDetails += `- ${data.count} post per ${channel} (Formati preferiti: ${formats})\n`;
                totalPostsCalculated += data.count;
            }
        });
    } else {
        requestDetails = `- Genera ${ped.posts_count || 5} post distribuiti sui canali attivi.`;
        totalPostsCalculated = ped.posts_count || 5;
    }

    // Iniezione Brief Creativo (dal "Cervello Senior")
    let briefSection = "";
    if (creativeBrief) {
        briefSection = `
        ⚠️ TASSATIVO - SEGUI QUESTA SCALETTA CONCORDATA:
        ${creativeBrief}
        (Usa questi argomenti esatti. Non inventarne altri se la scaletta copre il numero richiesto).
        `;
    } else {
        briefSection = `Strategia: ${objective}`;
    }

    // Costruzione Messaggio Utente
    const userPrompt = `
      Cliente: "${clientName}"
      
      RICHIESTA:
      Genera ESATTAMENTE ${totalPostsCalculated} post.
      
      STRUTTURA CANALI:
      ${requestDetails}
      
      ${briefSection}
      
      GUIDA STRATEGICA:
      - Obiettivo: ${objective}
      - Tono: ${tone}
      - ${negativeRules}
      
      ISTRUZIONI DI SCRITTURA (Advanced):
      1. HOOK: La prima riga deve catturare l'attenzione (Domanda, Affermazione forte).
      2. CORPO: Valore reale, niente frasi fatte.
      3. CTA: Chiara e unica per post (es. "Salva il post", "Clicca il link").
      4. VISUAL: Nel 'media_prompt', specifica se serve una "FOTO" (realistica) o una "GRAFICA" (testo su immagine). Descrivi in INGLESE.
      
      STILE (Golden Samples):
      ${goldenSamples}
      
      OUTPUT RICHIESTO (JSON Array puro):
      [
        {
          "channel": "...", "post_type": "...", 
          "copy_text": "...", "media_prompt": "..."
        }
      ]
      
      IMPORTANTE:
      - Rispettare esattamente il numero di post per canale richiesto.
      - NON inserire date nel JSON.
    `;

    // Istruzione di Sistema per l'Orchestrator
    const systemInstruction = "Sei un Senior Social Media Copywriter. Rispondi esclusivamente con un Array JSON valido di post.";

    // 3. CHIAMATA AI TRAMITE GATEWAY
    const textResponse = await AIOrchestrator.execute({
        task: 'COPYWRITER', // Usa la configurazione del ruolo COPYWRITER nel DB
        systemInstruction: systemInstruction,
        userMessage: userPrompt,
        jsonMode: true
    });

    // 4. Parsing e Pulizia
    let postsContent = cleanAndParseJSON(textResponse);

    // Se l'AI ne ha generati troppi, tagliamo l'array
    if (postsContent.length > totalPostsCalculated) {
        postsContent = postsContent.slice(0, totalPostsCalculated);
    }

    // 5. DISTRIBUZIONE MATEMATICA DATE
    const totalDuration = endDate.getTime() - startDate.getTime();
    const interval = postsContent.length > 1 ? totalDuration / (postsContent.length - 1) : 0;

    const postsToSave = postsContent.map((post: any, index: number) => {
        // Calcolo matematico della data
        const postTime = startDate.getTime() + (interval * index);
        const postDate = new Date(postTime);
        postDate.setHours(10, 0, 0, 0); // Orario fisso 10:00

        return {
            ped_id: pedId,
            channel: post.channel,
            post_type: post.post_type || "Image",
            scheduled_at: postDate.toISOString(),
            copy_text: post.copy_text,
            media_prompt: post.media_prompt,
            status: 'draft',
            media_urls: [] 
        };
    });

    // 6. Salvataggio nel DB
    const { error: saveError } = await supabase.from("social_posts").insert(postsToSave);
    if (saveError) throw saveError;

    return NextResponse.json({ success: true, count: postsToSave.length });

  } catch (error: any) {
    console.error("ERRORE GENERAZIONE PED:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}